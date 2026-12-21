package com.andysmiledental.api.service.impl.doctor;

import com.andysmiledental.api.dto.response.PageResponse;
import com.andysmiledental.api.dto.response.booking.BookingDetailResponse;
import com.andysmiledental.api.dto.response.doctor.BookingTaskResponse;
import com.andysmiledental.api.dto.request.doctor.CompleteWithoutChargeRequest;
import com.andysmiledental.api.constant.NoChargeReason;
import com.andysmiledental.api.constant.InvoiceCollectionFlow;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.BookingStatusHistory;
import com.andysmiledental.api.entity.DoctorSchedule;
import com.andysmiledental.api.entity.Patient;
import com.andysmiledental.api.entity.PatientProfile;
import com.andysmiledental.api.entity.MedicalRecord;
import com.andysmiledental.api.entity.RecordEntry;
import com.andysmiledental.api.entity.Invoice;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.BookingRepository;
import com.andysmiledental.api.repository.BookingStatusHistoryRepository;
import com.andysmiledental.api.repository.MedicalRecordRepository;
import com.andysmiledental.api.repository.StaffRepository;
import com.andysmiledental.api.repository.RecordEntryRepository;
import com.andysmiledental.api.repository.InvoiceRepository;
import com.andysmiledental.api.repository.ServiceOrderRepository;
import com.andysmiledental.api.repository.QueueEntryRepository;
import com.andysmiledental.api.constant.QueueEntryStatus;
import com.andysmiledental.api.service.interfaces.doctor.IDoctorBookingService;
import com.andysmiledental.api.service.interfaces.shared.INotificationService;
import com.andysmiledental.api.service.impl.shared.QueueCommandService;
import com.andysmiledental.api.service.interfaces.shared.IQueueQueryService;
import com.andysmiledental.api.service.impl.shared.IdempotencyService;
import com.andysmiledental.api.service.impl.shared.ClinicalCompletionValidator;
import com.andysmiledental.api.constant.BookingStatus;
import com.andysmiledental.api.sse.BookingSsePublisher;
import com.andysmiledental.api.sse.SseEventType;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import java.util.List;

@Service
@RequiredArgsConstructor
public class DoctorBookingServiceImpl implements IDoctorBookingService {

    private final BookingRepository bookingRepository;
    private final BookingStatusHistoryRepository bookingStatusHistoryRepository;
    private final MedicalRecordRepository medicalRecordRepository;
    private final INotificationService notificationService;
    private final StaffRepository staffRepository;
    private final RecordEntryRepository recordEntryRepository;
    private final InvoiceRepository invoiceRepository;
    private final ServiceOrderRepository serviceOrderRepository;
    private final QueueCommandService queueCommandService;
    private final IQueueQueryService queueQueryService;
    private final IdempotencyService idempotencyService;
    private final QueueEntryRepository queueEntryRepository;
    private final ClinicalCompletionValidator clinicalCompletionValidator;
    private final BookingSsePublisher bookingSsePublisher;

    /**
     * Lấy danh sách booking task list của bác sĩ theo ngày làm việc.
     * Nếu date null thì mặc định lấy hôm nay (LocalDate.now()).
     * Hỗ trợ lọc theo bookingStatus và keyword (tên bệnh nhân hoặc booking_code).
     * Kết quả sắp xếp theo giờ bắt đầu ca tăng dần, rồi đến giờ đặt lịch.
     */
    @Override
    @Transactional(readOnly = true)
    public PageResponse<BookingTaskResponse> getDoctorTaskList(
            String staffId,
            LocalDate date,
            Integer status,
            String keyword,
            int page,
            int size
    ) {
        // Mặc định lấy hôm nay nếu không truyền ngày
        LocalDate workDate = (date != null) ? date : LocalDate.now();

        // Chuẩn hoá keyword: trim và chuyển null nếu rỗng để query LIKE hoạt động đúng
        String normalizedKeyword = (keyword != null && !keyword.isBlank()) ? keyword.trim() : null;

        Pageable pageable = PageRequest.of(page, size);
        Page<Booking> bookingPage = bookingRepository.findDoctorTaskList(
                staffId, workDate, status, normalizedKeyword, pageable
        );

        // Map Page<Booking> sang Page<BookingTaskResponse> rồi bọc vào PageResponse
        Page<BookingTaskResponse> responsePage = bookingPage.map(this::mapToTaskResponse);
        return PageResponse.from(responsePage);
    }

    /**
     * Xem chi tiết booking: kiểm tra quyền sở hữu lịch, trả về đầy đủ thông tin
     * bao gồm allergyNote và medicalHistory của bệnh nhân.
     */
    @Override
    @Transactional(readOnly = true)
    public BookingDetailResponse getBookingDetail(String bookingId, String staffId) {
        // Tìm booking, không có thì báo lỗi
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking: " + bookingId));

        // Kiểm tra booking phải thuộc lịch của bác sĩ đang đăng nhập
        checkDoctorOwnership(booking, staffId, "xem");

        return mapToDetailResponse(booking);
    }

    /**
     * Tiếp nhận bệnh nhân đã check-in và ghi Bác sĩ thực hiện trong cùng transaction.
     */
    @Override
    @Transactional
    public BookingDetailResponse acceptBooking(String bookingId, String staffId, String idempotencyKey, String reason) {
        // Khóa Booking trước để hai request cùng Booking được tuần tự hóa trước idempotency lookup.
        Booking booking = bookingRepository.findByIdWithLock(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking: " + bookingId));

        var idempotency = idempotencyService.begin(
                staffId, "DOCTOR_ACCEPT", idempotencyKey, "bookingId=" + bookingId);
        if (idempotency.replay()) {
            checkDoctorOwnership(booking, staffId, "tiếp nhận");
            return mapToDetailResponse(booking);
        }

        // Kiểm tra bác sĩ có quyền thấ với booking này không
        checkDoctorOwnership(booking, staffId, "tiếp nhận");

        // Chỉ tiếp nhận khi bệnh nhân đã được check-in
        int currentStatus = booking.getBookingStatus();
        if (currentStatus != 2) {
            throw new BadRequestException("Chỉ có thể tiếp nhận booking đang CHECKED_IN");
        }

        var doctor = staffRepository.findById(staffId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy bác sĩ"));

        // BR-16: người không đứng đầu hàng chờ chỉ được tiếp nhận khi có lý do.
        boolean outOfOrder = isOutOfOrder(booking, staffId);
        String trimmedReason = reason == null ? "" : reason.trim();
        if (outOfOrder && trimmedReason.isEmpty()) {
            throw new BadRequestException("Tiếp nhận sai thứ tự hàng chờ, vui lòng nhập lý do");
        }

        // Chuyển sang IN_PROGRESS(3), ghi thời gian bắt đầu khám
        LocalDateTime now = LocalDateTime.now();
        queueCommandService.markAccepted(booking, doctor, now, outOfOrder, trimmedReason);
        booking.setBookingStatus(3);
        booking.setInProgressAt(now);
        booking.setAcceptedBy(doctor);
        bookingRepository.save(booking);

        // Lưu lịch sử thay đổi trạng thái
        saveStatusHistory(booking, currentStatus, 3, "Bác sĩ tiếp nhận khám");

        idempotencyService.succeed(idempotency, "BOOKING", bookingId);

        // Chỉ báo hàng đợi sau commit khi lần tiếp nhận này đã đổi Booking sang IN_PROGRESS.
        bookingSsePublisher.publish(SseEventType.PATIENT_CALLED, bookingId,
                BookingStatus.values()[booking.getBookingStatus()].name(), null, true, true, staffId);

        return mapToDetailResponse(booking);
    }

    /** Bệnh nhân này không phải người tiếp theo của hàng chờ bác sĩ (theo đúng thứ tự phục vụ). */
    private boolean isOutOfOrder(Booking booking, String staffId) {
        if (booking.getDoctorSchedule() == null) return false;
        var next = queueQueryService.getDoctorQueue(staffId, booking.getDoctorSchedule().getWorkDate())
                .getNextPatient();
        return next != null && !booking.getBookingId().equals(next.getBookingId());
    }

    /** Ghi mốc hoàn thành chuyên môn và chỉ chuyển DONE khi Invoice đã PAID. */
    @Override
    @Transactional
    public BookingDetailResponse completeVisit(String bookingId, String staffId, String idempotencyKey) {
        Booking booking = bookingRepository.findByIdWithLock(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking: " + bookingId));
        checkDoctorOwnership(booking, staffId, "hoàn thành ca khám");
        var idempotency = idempotencyService.begin(
                staffId, "DOCTOR_COMPLETE_VISIT", idempotencyKey, "bookingId=" + bookingId);
        if (idempotency.replay()) return mapToDetailResponse(booking);

        Invoice invoice = invoiceRepository.findMainByBookingIdWithLock(bookingId)
                .orElseThrow(() -> new ConflictException("Ca khám chưa có khoản thu đang hiệu lực"));
        if (booking.getClinicalCompletedAt() != null) {
            throw new ConflictException("Ca khám đã hoàn thành chuyên môn");
        }
        if (invoice.getCollectionFlow() == InvoiceCollectionFlow.POST_EXAM) {
            if (invoice.getStatus() != 1 || (booking.getBookingStatus() != 3
                    && booking.getBookingStatus() != 7)) {
                throw new ConflictException("Ca thu sau khám chưa ở trạng thái có thể hoàn thành");
            }
        } else if (invoice.getCollectionFlow() == InvoiceCollectionFlow.PRE_PROCEDURE) {
            if (invoice.getStatus() != 2 || booking.getBookingStatus() != 3) {
                throw new ConflictException("Ca thu trước thủ thuật phải được quầy xác nhận trước");
            }
        } else {
            throw new ConflictException("Khoản thu chưa được bác sĩ chọn luồng ca khám");
        }

        MedicalRecord record = medicalRecordRepository.findByBookingId(bookingId)
                .orElseThrow(() -> new BadRequestException("Booking chưa có phiếu khám"));
        clinicalCompletionValidator.validate(record,
                recordEntryRepository.findByMedicalRecordId(record.getMedicalRecordId()));
        if (invoice.getTreatmentSession() != null && invoice.getTreatmentSession().getStatus() != 1) {
            throw new ConflictException("Bác sĩ cần hoàn thành buổi điều trị trước khi kết thúc ca khám");
        }

        LocalDateTime now = LocalDateTime.now();
        booking.setClinicalCompletedAt(now);
        int oldStatus = booking.getBookingStatus();
        if (invoice.getCollectionFlow() == InvoiceCollectionFlow.PRE_PROCEDURE) {
            booking.setBookingStatus(4);
            booking.setCompletedAt(now);
        } else {
            booking.setBookingStatus(7);
        }
        bookingRepository.save(booking);
        queueCommandService.markCompleted(booking, now);
        if (oldStatus != booking.getBookingStatus()) {
            saveStatusHistory(booking, oldStatus, booking.getBookingStatus(),
                    invoice.getCollectionFlow() == InvoiceCollectionFlow.PRE_PROCEDURE
                            ? "Bác sĩ hoàn thành thủ thuật sau khi đã thu tiền"
                            : "Bác sĩ hoàn thành chuyên môn, chờ thu tiền");
        }
        idempotencyService.succeed(idempotency, "BOOKING", bookingId);
        // Hoàn thành chuyên môn đổi trạng thái hiển thị ở danh sách lịch đến khám.
        bookingSsePublisher.publishArrivalsChanged(bookingId, booking.getBookingStatus(), staffId);
        return mapToDetailResponse(booking);
    }

    /** Hoàn tất ca không thu sau khi hồ sơ chuyên môn đạt điều kiện tối thiểu. */
    @Override
    @Transactional
    public Map<String, Object> completeWithoutCharge(String bookingId,
                                                     String staffId,
                                                     CompleteWithoutChargeRequest request,
                                                     String idempotencyKey) {
        Booking booking = bookingRepository.findByIdWithLock(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking: " + bookingId));
        String note = request.getNote() == null ? "" : request.getNote().trim();
        var idempotency = idempotencyService.begin(
                staffId,
                "DOCTOR_COMPLETE_WITHOUT_CHARGE",
                idempotencyKey,
                "bookingId=" + bookingId + "&reason=" + request.getReason() + "&note=" + note);
        if (idempotency.replay()) {
            checkDoctorOwnership(booking, staffId, "hoàn tất không thu");
            return buildCompletionResult(booking);
        }
        checkDoctorOwnership(booking, staffId, "hoàn tất không thu");
        if (booking.getBookingStatus() != 3) {
            throw new BadRequestException("Chỉ có thể hoàn tất booking đang IN_PROGRESS");
        }
        if (request.getReason() == NoChargeReason.OTHER
                && note.isBlank()) {
            throw new BadRequestException("Ghi chú là bắt buộc khi lý do là OTHER");
        }

        MedicalRecord record = medicalRecordRepository.findByBookingId(bookingId)
                .orElseThrow(() -> new BadRequestException("Booking chưa có phiếu khám"));
        var entries = recordEntryRepository.findByMedicalRecordId(record.getMedicalRecordId());
        clinicalCompletionValidator.validate(record, entries);

        List<Invoice> invoices = invoiceRepository.findByBooking_BookingId(bookingId);
        boolean hasPendingInvoice = invoices.stream()
                .map(Invoice::getStatus)
                .anyMatch(status -> status == 1 || status == 2);
        if (hasPendingInvoice) {
            throw new BadRequestException("Booking đang có Invoice chờ thu hoặc đã thu, không thể hoàn tất không thu");
        }
        if (serviceOrderRepository.findByBooking_BookingIdAndStatusIn(bookingId, List.of(1)).isPresent()) {
            throw new BadRequestException("Phiếu chỉ định đang chờ thu ngân lập Invoice");
        }
        List<Invoice> drafts = invoices.stream().filter(invoice -> invoice.getStatus() == 0).toList();
        if (drafts.stream().anyMatch(invoice -> !invoice.getItems().isEmpty())) {
            throw new BadRequestException("Bỏ các dịch vụ đã chọn ở bước 2 trước khi kết thúc không thu phí");
        }

        // Bác sĩ đã mở phần chọn dịch vụ rồi bệnh nhân đổi ý: hủy nháp rỗng để ca không còn khoản thu treo.
        drafts.forEach(invoice -> {
            invoice.setStatus(3);
            invoiceRepository.save(invoice);
        });

        LocalDateTime now = LocalDateTime.now();
        booking.setNoChargeReason(request.getReason());
        booking.setNoChargeNote(note.isBlank() ? null : note);
        booking.setBookingStatus(4);
        booking.setClinicalCompletedAt(now);
        booking.setCompletedAt(now);
        bookingRepository.save(booking);
        queueCommandService.markCompleted(booking, now);
        saveStatusHistory(booking, 3, 4, "Bác sĩ hoàn tất ca không thu");
        idempotencyService.succeed(idempotency, "BOOKING", bookingId);
        // Chỉ báo sau lần hoàn tất thật, replay đã trả về ở đầu method.
        bookingSsePublisher.publishArrivalsChanged(bookingId, booking.getBookingStatus(), staffId);

        return buildCompletionResult(booking);
    }

    /** Dựng response ổn định cho lần hoàn tất đầu tiên và request replay. */
    private Map<String, Object> buildCompletionResult(Booking booking) {
        Map<String, Object> result = new HashMap<>();
        result.put("done", booking.getBookingStatus() == 4);
        result.put("bookingId", booking.getBookingId());
        result.put("completedAt", booking.getCompletedAt() != null
                ? booking.getCompletedAt().toString() : null);
        return result;
    }

    // PRIVATE HELPERS

    /**
     * Kiểm tra bác sĩ có quyền thao tác trên booking không.
     * Booking phải thuộc DoctorSchedule của chính bác sĩ đó.
     */
    private void checkDoctorOwnership(Booking booking, String staffId, String action) {
        DoctorSchedule schedule = booking.getDoctorSchedule();
        if (schedule == null || !schedule.getDoctor().getStaffId().equals(staffId)) {
            throw new AccessDeniedException("Bạn không có quyền " + action + " booking này");
        }
    }

    /**
     * Lưu một bản ghi BookingStatusHistory sau mỗi lần thay đổi trạng thái booking.
     */
    private void saveStatusHistory(Booking booking, int oldStatus, int newStatus, String note) {
        BookingStatusHistory history = BookingStatusHistory.builder()
                .id(UUID.randomUUID().toString())
                .booking(booking)
                .oldStatus(oldStatus)
                .newStatus(newStatus)
                .note(note)
                .build();
        bookingStatusHistoryRepository.save(history);
    }

    /**
     * Map Booking entity sang BookingTaskResponse.
     * Lấy thông tin bệnh nhân qua patientProfile → patient.
     * Lấy thông tin lịch qua doctorSchedule → service, room.
     */
    private BookingTaskResponse mapToTaskResponse(Booking booking) {
        PatientProfile profile = booking.getPatientProfile();
        Patient patient = profile.getPatient();
        DoctorSchedule schedule = booking.getDoctorSchedule();
        Integer queueNumber = queueEntryRepository.findActiveByBookingId(
                        booking.getBookingId(),
                        java.util.List.of(QueueEntryStatus.WAITING, QueueEntryStatus.IN_PROGRESS))
                .map(entry -> entry.getQueueNumber())
                .orElse(null);
        Invoice activeInvoice = invoiceRepository.findActiveByBookingId(booking.getBookingId()).orElse(null);

        return BookingTaskResponse.builder()
                // Booking info
                .bookingId(booking.getBookingId())
                .bookingCode(booking.getBookingCode())
                .bookingStatus(booking.getBookingStatus())
                .bookingType(booking.getBookingType())
                .bookedAt(booking.getBookedAt())
                .checkedInAt(booking.getCheckedInAt())
                .queueNumber(queueNumber)
                // Payment
                .paymentStatus(booking.getPaymentStatus())
                .paymentMethod(booking.getPaymentMethod())
                .collectionFlow(activeInvoice != null ? activeInvoice.getCollectionFlow() : null)
                .clinicalCompletedAt(booking.getClinicalCompletedAt())
                // Schedule có thể null nếu CONSULTATION chưa được gán.
                .scheduledDate(schedule != null ? schedule.getWorkDate() : null)
                .startTime(schedule != null ? schedule.getStartTime() : null)
                .endTime(schedule != null ? schedule.getEndTime() : null)
                .serviceName(schedule != null && schedule.getService() != null
                        ? schedule.getService().getServiceName() : null)
                .roomName(schedule != null && schedule.getRoom() != null
                        ? schedule.getRoom().getRoomName() : null)
                .doctorName(schedule != null && schedule.getDoctor() != null
                        ? schedule.getDoctor().getFullName() : null)
                // Patient info
                .patientId(patient.getPatientId())
                .patientCode(patient.getPatientCode())
                .patientName(patient.getFullName())
                .patientPhone(patient.getPhoneNumber())
                .allergyNote(patient.getAllergyNote())
                .build();
    }

    /**
     * Map Booking entity sang BookingDetailResponse.
     * Bao gồm thông tin lịch, bác sĩ, bệnh nhân, allergyNote, medicalHistory.
     */
    private BookingDetailResponse mapToDetailResponse(Booking booking) {
        DoctorSchedule schedule = booking.getDoctorSchedule();
        PatientProfile profile = booking.getPatientProfile();
        Patient patient = profile.getPatient();

        return BookingDetailResponse.builder()
                // Booking core
                .bookingId(booking.getBookingId())
                .bookingCode(booking.getBookingCode())
                .bookingStatus(booking.getBookingStatus())
                .bookingType(booking.getBookingType())
                .paymentStatus(booking.getPaymentStatus())
                .paymentMethod(booking.getPaymentMethod())
                .note(booking.getNote())
                .cancelReason(booking.getCancelReason())
                // Timestamps
                .bookedAt(booking.getBookedAt())
                .checkedInAt(booking.getCheckedInAt())
                .inProgressAt(booking.getInProgressAt())
                .completedAt(booking.getCompletedAt())
                .clinicalCompletedAt(booking.getClinicalCompletedAt())
                .cancelledAt(booking.getCancelledAt())
                // Lịch khám
                .doctorScheduleId(schedule != null ? schedule.getDoctorScheduleId() : null)
                .scheduledDate(schedule != null ? schedule.getWorkDate() : null)
                .startTime(schedule != null ? schedule.getStartTime() : null)
                .endTime(schedule != null ? schedule.getEndTime() : null)
                .serviceName(schedule != null && schedule.getService() != null
                        ? schedule.getService().getServiceName() : null)
                .serviceType(schedule != null && schedule.getService() != null
                        ? schedule.getService().getServiceType() : null)
                .roomName(schedule != null && schedule.getRoom() != null
                        ? schedule.getRoom().getRoomName() : null)
                // Bác sĩ
                .doctorId(schedule != null ? schedule.getDoctor().getStaffId() : null)
                .doctorName(schedule != null ? schedule.getDoctor().getFullName() : null)
                // Bệnh nhân
                .patientProfileId(profile.getPatientProfileId())
                .patientId(patient.getPatientId())
                .patientCode(patient.getPatientCode())
                .patientName(patient.getFullName())
                .patientPhone(patient.getPhoneNumber())
                // Thông tin y tế nhạy cảm
                .allergyNote(patient.getAllergyNote())
                .medicalHistory(patient.getMedicalHistory())
                .build();
    }
}

