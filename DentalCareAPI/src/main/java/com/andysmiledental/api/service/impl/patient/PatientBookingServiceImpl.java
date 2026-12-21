package com.andysmiledental.api.service.impl.patient;

import com.andysmiledental.api.constant.BookingStatus;
import org.hibernate.Hibernate;
import com.andysmiledental.api.dto.request.booking.CreateBookingRequest;
import com.andysmiledental.api.dto.request.booking.RescheduleBookingRequest;
import com.andysmiledental.api.dto.response.admin.DentalServiceResponse;
import com.andysmiledental.api.dto.response.booking.AvailableDoctorResponse;
import com.andysmiledental.api.dto.response.booking.AvailableSlotResponse;
import com.andysmiledental.api.dto.response.booking.AvailabilitySummaryResponse;
import com.andysmiledental.api.dto.response.booking.BookingResponse;
import com.andysmiledental.api.dto.response.booking.DoctorUpcomingSlotResponse;
import com.andysmiledental.api.entity.*;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.dto.request.booking.CancelBookingRequest;
import com.andysmiledental.api.repository.*;
import com.andysmiledental.api.service.interfaces.shared.INotificationService;
import com.andysmiledental.api.service.interfaces.patient.IPatientBookingService;
import com.andysmiledental.api.service.impl.shared.IdempotencyService;
import com.andysmiledental.api.service.impl.shared.CodeGenerator;
import com.andysmiledental.api.sse.BookingSsePublisher;
import com.andysmiledental.api.sse.NotificationSsePublisher;
import com.andysmiledental.api.sse.SseEventType;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class PatientBookingServiceImpl implements IPatientBookingService {

    // Bệnh nhân phải huỷ lịch trước giờ hẹn ít nhất số giờ này (CR-10, BR-06)
    static final int MIN_CANCEL_HOURS_BEFORE_SLOT = 2;

    // Múi giờ phòng khám, dùng để so giờ bắt đầu slot với giờ hiện tại
    private static final ZoneId CLINIC_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    // Slot đã tới hoặc đã qua giờ bắt đầu thì không cho đặt mới hay dời lịch vào nữa
    // Thêm "BS." trước tên bác sĩ trong thông báo, bỏ qua khi tên đã có sẵn học hàm hoặc chức danh.
    private static String withDoctorTitle(String fullName) {
        if (fullName == null || fullName.isBlank()) return "bác sĩ";
        String name = fullName.trim();
        return name.matches("(?i)^(BS|BSCKI{0,2}|CKI{1,2}|ThS|TS|PGS|GS)\\.?\\s.*|^Bác sĩ\\s.*") ? name : "BS. " + name;
    }

    private boolean isSlotStarted(DoctorSchedule schedule) {
        LocalDateTime slotStart = LocalDateTime.of(schedule.getWorkDate(), schedule.getStartTime());
        return !slotStart.isAfter(LocalDateTime.now(CLINIC_ZONE));
    }

    private final DentalServiceRepository dentalServiceRepository;
    private final DoctorScheduleRepository doctorScheduleRepository;
    private final BookingRepository bookingRepository;
    private final CodeGenerator codeGenerator;
    private final PatientProfileRepository patientProfileRepository;
    private final BookingStatusHistoryRepository bookingStatusHistoryRepository;
    private final NotificationRepository notificationRepository;
    private final AccountRepository accountRepository;
    private final INotificationService notificationService;
    private final BookingSsePublisher bookingSsePublisher;
    private final NotificationSsePublisher notificationSsePublisher;
    private final IdempotencyService idempotencyService;

    // Số ngày tối đa một lần hỏi tóm tắt lịch (đủ hiện một tháng lịch kèm vài ngày đầu tháng sau)
    @Value("${app.booking.availability.max-days:62}")
    private int availabilityMaxDays;

    // Số ngày tối đa của lịch khám một bác sĩ ở trang bác sĩ public
    @Value("${app.booking.doctor-upcoming.max-days:14}")
    private int doctorUpcomingMaxDays;


    @Override
    public List<DentalServiceResponse> getActiveServices() {
        return dentalServiceRepository.findAllActiveServices()
                .stream()
                .map(this::mapToServiceResponse)
                .collect(Collectors.toList());
    }


    @Override
    public List<AvailableDoctorResponse> getAvailableDoctors(Integer serviceId, LocalDate workDate) {
        if (workDate.isBefore(LocalDate.now())) {
            throw new BadRequestException("Ngày khám không được trong quá khứ");
        }


        // (Nếu Repository của bạn đang nhận java.util.Date, hãy cast hoặc chỉnh sửa param trong Repo thành java.time.LocalDate để khớp hoàn toàn ở đây)
        List<DoctorSchedule> schedules = doctorScheduleRepository
                .findAvailableSchedulesByServiceAndDate(serviceId, workDate);

        Map<String, List<DoctorSchedule>> groupedByDoctor = schedules.stream()
                .collect(Collectors.groupingBy(ds -> ds.getDoctor().getStaffId()));

        return groupedByDoctor.entrySet().stream()
                .map(entry -> {
                    DoctorSchedule first = entry.getValue().get(0);
                    Staff doctor = first.getDoctor();
                    long slotCount = entry.getValue().size();

                    return AvailableDoctorResponse.builder()
                            .staffId(doctor.getStaffId())
                            .fullName(doctor.getFullName())
                            .degree(doctor.getDegree())
                            .avatarUrl(doctor.getAvatarUrl())
                            .departmentName(doctor.getDepartment() != null
                                    ? doctor.getDepartment().getDepartmentName() : null)
                            .experienceYears(doctor.getExperienceYears())
                            .availableSlotCount(slotCount)
                            .build();
                })
                .sorted(Comparator.comparing(AvailableDoctorResponse::getFullName))
                .collect(Collectors.toList());
    }

    // BƯỚC 3: Lấy danh sách slot theo service + ngày + bác sĩ

    @Override
    public List<AvailableSlotResponse> getAvailableSlots(Integer serviceId, LocalDate workDate, String doctorStaffId) {
        if (workDate.isBefore(LocalDate.now())) {
            throw new BadRequestException("Ngày khám không được trong quá khứ");
        }

        List<DoctorSchedule> slots = doctorScheduleRepository
                .findAvailableSlots(serviceId, workDate, doctorStaffId);

        return slots.stream()
                .map(ds -> AvailableSlotResponse.builder()
                        .doctorScheduleId(ds.getDoctorScheduleId())
                        .doctorStaffId(ds.getDoctor().getStaffId())
                        .doctorName(ds.getDoctor().getFullName())
                        .doctorAvatarUrl(ds.getDoctor().getAvatarUrl())
                        .workDate(ds.getWorkDate())
                        .startTime(ds.getStartTime())
                        .endTime(ds.getEndTime())
                        .remainingSlots(ds.getMaxSlots() - ds.getCurrentSlots())
                        .roomName(ds.getRoom() != null ? ds.getRoom().getRoomName() : null)
                        .serviceName(ds.getService().getServiceName())
                        .build())
                .collect(Collectors.toList());
    }

    // Tóm tắt lịch theo khoảng ngày: đếm khung còn chỗ, chưa qua giờ, theo từng ngày.
    // Dùng cho dải 7 ngày, lịch tháng và nút "Lịch sớm nhất" ở luồng đặt lịch.
    @Override
    public AvailabilitySummaryResponse getAvailabilitySummary(Integer serviceId, LocalDate fromDate,
                                                              LocalDate toDate, String doctorStaffId) {
        LocalDate today = LocalDate.now(CLINIC_ZONE);
        LocalDate from = fromDate == null || fromDate.isBefore(today) ? today : fromDate;
        if (toDate == null || toDate.isBefore(from)) {
            throw new BadRequestException("Ngày kết thúc phải từ ngày bắt đầu trở đi");
        }
        LocalDate maxTo = from.plusDays(availabilityMaxDays - 1L);
        LocalDate to = toDate.isAfter(maxTo) ? maxTo : toDate;
        String doctorFilter = doctorStaffId == null || doctorStaffId.isBlank() ? null : doctorStaffId;

        List<DoctorSchedule> slots = doctorScheduleRepository
                .findAvailableSlotsInRange(serviceId, from, to, doctorFilter)
                .stream()
                .filter(slot -> !isSlotStarted(slot))
                .collect(Collectors.toList());

        // Gom theo ngày, giữ thứ tự ngày tăng dần
        Map<LocalDate, List<DoctorSchedule>> byDate = slots.stream()
                .collect(Collectors.groupingBy(DoctorSchedule::getWorkDate, TreeMap::new, Collectors.toList()));
        List<AvailabilitySummaryResponse.DayAvailability> days = byDate.entrySet().stream()
                .map(entry -> AvailabilitySummaryResponse.DayAvailability.builder()
                        .workDate(entry.getKey())
                        .slotCount(entry.getValue().size())
                        .doctorCount((int) entry.getValue().stream()
                                .map(ds -> ds.getDoctor().getStaffId()).distinct().count())
                        .earliestTime(entry.getValue().get(0).getStartTime())
                        .build())
                .collect(Collectors.toList());

        DoctorSchedule earliest = slots.isEmpty() ? null : slots.get(0);
        return AvailabilitySummaryResponse.builder()
                .fromDate(from)
                .toDate(to)
                .earliestDate(earliest != null ? earliest.getWorkDate() : null)
                .earliestTime(earliest != null ? earliest.getStartTime() : null)
                .lastOpenDate(doctorScheduleRepository.findLastOpenDate(serviceId, doctorFilter))
                .days(days)
                .build();
    }

    // Lịch trống của một bác sĩ trong N ngày tới cho trang bác sĩ public: N tối thiểu 1, tối đa theo cấu hình,
    // chỉ trả khung còn chỗ và chưa tới giờ bắt đầu.
    @Override
    public List<DoctorUpcomingSlotResponse> getDoctorUpcomingSlots(String doctorStaffId, int days) {
        if (doctorStaffId == null || doctorStaffId.isBlank()) {
            throw new BadRequestException("Thiếu mã bác sĩ");
        }
        int safeDays = Math.max(1, Math.min(days, doctorUpcomingMaxDays));
        LocalDate today = LocalDate.now(CLINIC_ZONE);
        return doctorScheduleRepository
                .findAvailableSlotsByDoctorInRange(doctorStaffId, today, today.plusDays(safeDays - 1L))
                .stream()
                .filter(slot -> !isSlotStarted(slot))
                .map(ds -> DoctorUpcomingSlotResponse.builder()
                        .doctorScheduleId(ds.getDoctorScheduleId())
                        .doctorStaffId(ds.getDoctor().getStaffId())
                        .doctorName(ds.getDoctor().getFullName())
                        .doctorAvatarUrl(ds.getDoctor().getAvatarUrl())
                        .serviceId(ds.getService().getServiceId())
                        .serviceName(ds.getService().getServiceName())
                        .workDate(ds.getWorkDate())
                        .startTime(ds.getStartTime())
                        .endTime(ds.getEndTime())
                        .remainingSlots(ds.getMaxSlots() - ds.getCurrentSlots())
                        .roomName(ds.getRoom() != null ? ds.getRoom().getRoomName() : null)
                        .build())
                .collect(Collectors.toList());
    }

    // BƯỚC 4: Tạo booking

    @Override
    @Transactional
    public BookingResponse createBooking(CreateBookingRequest request, String accountId, String idempotencyKey) {

        // 1. Fetch Account lên trước để dùng cho lịch sử đổi trạng thái và gửi thông báo.
        // Có Idempotency-Key thì khoá account trước, để hai request cùng key không cùng tạo bản ghi idempotency.
        boolean useIdempotency = idempotencyKey != null && !idempotencyKey.isBlank();
        Account account = (useIdempotency
                ? accountRepository.findByIdWithLock(accountId)
                : accountRepository.findById(accountId))
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản người dùng"));

        // Gửi lại cùng key và cùng nội dung (mạng chập chờn, bấm lại) thì trả đúng booking đã tạo,
        // không tạo booking thứ hai, không tăng current_slots, không gửi thông báo lần nữa
        IdempotencyService.IdempotencyDecision idempotency = null;
        if (useIdempotency) {
            idempotency = idempotencyService.begin(accountId, "PATIENT_CREATE_BOOKING", idempotencyKey,
                    canonicalCreatePayload(request));
            if (idempotency.replay()) {
                Booking replayBooking = bookingRepository.findById(idempotency.record().getResourceId())
                        .orElseThrow(() -> new NotFoundException("Không tìm thấy lịch hẹn đã tạo"));
                return mapToBookingResponse(replayBooking);
            }
        }

        // Kiểm tra tài khoản có bị khoá do bỏ hẹn nhiều lần không — nếu có thì chặn đặt lịch ngay
        if (account.isLocked()) {
            throw new BadRequestException("Tài khoản của bạn đang bị khoá do bỏ lịch hẹn nhiều lần. Vui lòng liên hệ phòng khám để được hỗ trợ mở khoá.");
        }

        // 2. Validate patientProfile thuộc account đang đăng nhập
        PatientProfile profile = patientProfileRepository
                .findById(request.getPatientProfileId())
                .orElseThrow(() -> new NotFoundException("Không tìm thấy hồ sơ bệnh nhân"));

        if (profile.isDeleted()) {
            throw new BadRequestException("Hồ sơ bệnh nhân đã bị xoá trong hệ thống");
        }

        // Kiểm tra quyền sở hữu profile lịch hẹn
        if (profile.getAccount() == null ||
                !profile.getAccount().getAccountId().equals(accountId)) {

            throw new AccessDeniedException("Bạn không có quyền đặt lịch với hồ sơ bệnh nhân này");
        }

        // 3. Kiểm tra trùng lặp lịch hẹn active (chỉ tính booking có workDate từ hôm nay trở đi)
        long activeCount = bookingRepository.countActiveBookingByProfile(
                request.getPatientProfileId(), LocalDate.now());
        if (activeCount > 0) {
            throw new ConflictException("Hồ sơ này đang có lịch hẹn chờ xác nhận hoặc đã được hệ thống ghi nhận. " +
                    "Vui lòng huỷ lịch cũ trước khi đặt lịch mới");
        }

        // 4. Validate bookingType
        Integer bookingType = request.getBookingType();
        if (!List.of(0, 1, 2).contains(bookingType)) {
            throw new BadRequestException("Loại lịch hẹn không hợp lệ");
        }

        // 5. Tìm kiếm DoctorSchedule phù hợp
        DoctorSchedule schedule;
        boolean hasChosenSlot = request.getDoctorScheduleId() != null && !request.getDoctorScheduleId().isBlank();

        // Bệnh nhân đã chọn khung cụ thể thì dùng đúng khung đó cho mọi loại lịch, kể cả tư vấn.
        // Chỉ tự gán khung tư vấn ít người nhất khi request không gửi khung (client cũ chỉ gửi workDate).
        if (bookingType == 0 && !hasChosenSlot) {
            if (request.getWorkDate() == null || request.getWorkDate().isBlank()) {
                throw new BadRequestException("Vui lòng chọn ngày khám tư vấn cụ thể");
            }
            LocalDate workDate = LocalDate.parse(request.getWorkDate(),
                    DateTimeFormatter.ofPattern("yyyy-MM-dd"));
            if (workDate.isBefore(LocalDate.now())) {
                throw new BadRequestException("Ngày hẹn tư vấn không được trong quá khứ");
            }

            // Bỏ các slot tư vấn đã qua giờ để không tự gán bệnh nhân vào khung giờ đã trôi qua
            List<DoctorSchedule> consultSlots = doctorScheduleRepository
                    .findConsultationSlotsForAutoAssign(workDate)
                    .stream()
                    .filter(slot -> !isSlotStarted(slot))
                    .collect(Collectors.toList());

            if (consultSlots.isEmpty()) {
                throw new NotFoundException("Hiện không có slot tư vấn nào khả dụng trong ngày " + workDate +
                        ". Vui lòng chọn ngày khác");
            }
            schedule = doctorScheduleRepository.findByIdWithLock(consultSlots.get(0).getDoctorScheduleId())
                    .orElseThrow(() -> new NotFoundException("Slot tư vấn không còn khả dụng"));
        } else {
            if (!hasChosenSlot) {
                throw new BadRequestException("Vui lòng chọn slot khám cụ thể từ danh sách của bác sĩ");
            }

            // Thread B phải đợi thread A commit trước, sau đó mới đọc được current_slots đã tăng.
            schedule = doctorScheduleRepository.findByIdWithLock(request.getDoctorScheduleId())
                    .orElseThrow(() -> new NotFoundException("Không tìm thấy thông tin slot khám được yêu cầu"));
            // Trigger lazy load doctor/service/room trong cùng transaction đang giữ lock
            Hibernate.initialize(schedule.getDoctor());
            Hibernate.initialize(schedule.getService());
            if (schedule.getRoom() != null) Hibernate.initialize(schedule.getRoom());
            // Khung phải thuộc đúng dịch vụ bệnh nhân đã chọn ở bước 1
            if (request.getServiceId() != null
                    && !request.getServiceId().equals(schedule.getService().getServiceId())) {
                throw new BadRequestException("Khung giờ được chọn không thuộc dịch vụ đã chọn");
            }
        }

        // 6. Kiểm tra tính khả dụng của Slot
        long reservationCount = bookingRepository.countReservationsByScheduleId(schedule.getDoctorScheduleId());
        if (reservationCount >= schedule.getMaxSlots()) {
            throw new ConflictException("Slot khám này vừa mới đầy, vui lòng lựa chọn một slot khác");
        }
        if (schedule.getConfirmStatus() != 2) {
            throw new BadRequestException("Slot đặt lịch này chưa được phê duyệt");
        }
        if (schedule.getStatus() != 0) {
            throw new BadRequestException("Slot đặt lịch này hiện đang không khả dụng");
        }
        if (!schedule.isActive()) {
            throw new BadRequestException("Slot đặt lịch này đã bị vô hiệu hoá trên hệ thống");
        }
        // Chặn cả trường hợp gọi API trực tiếp với slot đã qua giờ, giao diện chỉ tô xám
        if (isSlotStarted(schedule)) {
            throw new BadRequestException("Khung giờ này đã qua, vui lòng chọn khung giờ khác");
        }

        // 7. Khởi tạo thực thể Booking
        Booking booking = Booking.builder()
                .bookingId(UUID.randomUUID().toString())
                .doctorSchedule(schedule)
                .patientProfile(profile)
                .bookingType(bookingType)
                .bookingStatus(1)           // BOOKED
                .paymentStatus(0)           // UNPAID
                .note(request.getNote())
                .bookedAt(LocalDateTime.now())
                .build();

        // 8. Sinh mã booking duy nhất: khóa xếp hàng theo ngày rồi lấy số lớn nhất cộng 1 (CodeGenerator).
        // Khóa giữ tới khi giao dịch commit nên hai người đặt hai khung khác nhau cũng không sinh trùng mã.
        booking.setBookingCode(codeGenerator.nextBookingCode());
        bookingRepository.save(booking);

        // 9. Cập nhật số lượng chỗ của Schedule
        schedule.setCurrentSlots(schedule.getCurrentSlots() + 1);
        if (schedule.getCurrentSlots() >= schedule.getMaxSlots()) {
            schedule.setStatus(1); // FULL
        }
        doctorScheduleRepository.save(schedule);

        // 10. Ghi nhận lịch sử trạng thái đặt lịch (changedBy nhận thực thể account chuẩn xác)
        BookingStatusHistory history = BookingStatusHistory.builder()
                .id(UUID.randomUUID().toString())
                .booking(booking)
                .oldStatus(null)
                .newStatus(1)               // BOOKED
                .changedBy(account)
                .note("Bệnh nhân đặt lịch trực tuyến thành công")
                .build();
        bookingStatusHistoryRepository.save(history);

        // 11. Phát hành thông báo in-app
        String serviceName = schedule.getService().getServiceName();
        String doctorName  = schedule.getDoctor().getFullName();
        String workDateStr = schedule.getWorkDate().format(DateTimeFormatter.ofPattern("dd/MM/yyyy"));
        String timeStr     = schedule.getStartTime().toString();

        Notification notification = Notification.builder()
                .notificationId(UUID.randomUUID().toString())
                .account(account)
                .title("Đặt lịch hẹn thành công")
                .content(String.format("Lịch hẹn %s với %s vào ngày %s (%s) đã được xác nhận. Mã lịch hẹn của bạn là: %s",
                        serviceName, withDoctorTitle(doctorName), workDateStr, timeStr, booking.getBookingCode()))
                .notificationType(0)        // BOOKING TYPE
                .referenceId(booking.getBookingId())
                .read(false)
                .build();
        notificationRepository.save(notification);
        notificationSsePublisher.publish(account.getAccountId());

        // Báo bác sĩ và các tab lịch đến khám sau commit khi Booking mới được lưu.
        String doctorAccountId = accountRepository.findByStaff_StaffId(schedule.getDoctor().getStaffId())
                .map(Account::getAccountId).orElse(null);
        bookingSsePublisher.publish(SseEventType.BOOKING_CREATED, booking.getBookingId(),
                BookingStatus.BOOKED.name(), doctorAccountId, false, false);

        if (idempotency != null) {
            idempotencyService.succeed(idempotency, "BOOKING", booking.getBookingId());
        }
        return mapToBookingResponse(booking);
    }

    // Nội dung chuẩn hoá của yêu cầu đặt lịch để so khớp khi gửi lại cùng Idempotency-Key
    private String canonicalCreatePayload(CreateBookingRequest request) {
        return "patientProfileId=" + trimOrEmpty(request.getPatientProfileId())
                + "&doctorScheduleId=" + trimOrEmpty(request.getDoctorScheduleId())
                + "&bookingType=" + request.getBookingType()
                + "&serviceId=" + request.getServiceId()
                + "&workDate=" + trimOrEmpty(request.getWorkDate())
                + "&note=" + trimOrEmpty(request.getNote());
    }

    private static String trimOrEmpty(String value) {
        return value == null ? "" : value.trim();
    }

    // LỊCH SỬ BOOKING

    @Override
    public Page<BookingResponse> getMyBookings(String accountId, Integer status, Pageable pageable) {
        return bookingRepository.findByAccountId(accountId, status, pageable)
                .map(this::mapToBookingResponse);
    }

    // PRIVATE HELPERS

    private DentalServiceResponse mapToServiceResponse(DentalService service) {
        return DentalServiceResponse.builder()
                .serviceId(service.getServiceId())
                .serviceName(service.getServiceName())
                .description(service.getDescription())
                .imageUrl(service.getImageUrl())
                .serviceType(service.getServiceType())
                .price(service.getPrice())
                .durationMinutes(service.getDurationMinutes())
                .departmentId(service.getDepartment().getDepartmentId())
                .departmentName(service.getDepartment().getDepartmentName())
                .active(service.isActive())
                .build();
    }

    private BookingResponse mapToBookingResponse(Booking booking) {
        BookingResponse.BookingResponseBuilder builder = BookingResponse.builder()
                .bookingId(booking.getBookingId())
                .bookingCode(booking.getBookingCode())
                .bookingType(booking.getBookingType())
                .bookingTypeName(resolveBookingTypeName(booking.getBookingType()))
                .bookingStatus(booking.getBookingStatus())
                .bookingStatusName(resolveBookingStatusName(booking.getBookingStatus()))
                .paymentStatus(booking.getPaymentStatus())
                .paymentMethod(booking.getPaymentMethod())
                .note(booking.getNote())
                .cancelReason(booking.getCancelReason())
                .suggestedDate(booking.getSuggestedDate())
                .bookedAt(booking.getBookedAt())
                .checkedInAt(booking.getCheckedInAt())
                .completedAt(booking.getCompletedAt())
                .cancelledAt(booking.getCancelledAt())
                .createdAt(booking.getCreatedAt());

        if (booking.getPatientProfile() != null) {
            PatientProfile pp = booking.getPatientProfile();
            builder.patientProfileId(pp.getPatientProfileId());
            if (pp.getPatient() != null) {
                builder.patientName(pp.getPatient().getFullName());
            }
        }

        if (booking.getDoctorSchedule() != null) {
            DoctorSchedule ds = booking.getDoctorSchedule();
            builder.doctorScheduleId(ds.getDoctorScheduleId())
                    .workDate(ds.getWorkDate())
                    .startTime(ds.getStartTime())
                    .endTime(ds.getEndTime());

            if (ds.getDoctor() != null) {
                builder.doctorStaffId(ds.getDoctor().getStaffId())
                        .doctorName(ds.getDoctor().getFullName())
                        .doctorAvatarUrl(ds.getDoctor().getAvatarUrl());
            }
            if (ds.getService() != null) {
                builder.serviceName(ds.getService().getServiceName());
            }
            if (ds.getRoom() != null) {
                builder.roomName(ds.getRoom().getRoomName());
            }
        } else {
            // Booking tái khám chưa chọn giờ: hiện bác sĩ và tên kế hoạch để bệnh nhân nhận ra lịch nào
            TreatmentPlan plan = booking.getTreatmentPlan() != null
                    ? booking.getTreatmentPlan() : booking.getSourceTreatmentPlan();
            if (plan != null) {
                if (plan.getDoctor() != null) {
                    builder.doctorStaffId(plan.getDoctor().getStaffId())
                            .doctorName(plan.getDoctor().getFullName())
                            .doctorAvatarUrl(plan.getDoctor().getAvatarUrl());
                }
                builder.serviceName(plan.getPlanTitle());
            }
        }

        return builder.build();
    }

    private String resolveBookingTypeName(Integer type) {
        if (type == null) return "";
        return switch (type) {
            case 0 -> "Khám tư vấn";
            case 1 -> "Điều trị lần đầu";
            case 2 -> "Tái khám";
            default -> "Không xác định";
        };
    }

    private String resolveBookingStatusName(Integer status) {
        if (status == null) return "";
        return switch (status) {
            case 0 -> "Chờ xác nhận";
            case 1 -> "Đã đặt lịch";
            case 2 -> "Đã check-in";
            case 3 -> "Đang khám";
            case 4 -> "Hoàn thành";
            case 5 -> "Đã huỷ";
            case 6 -> "Không đến";
            case 7 -> "Chờ thanh toán";
            case 8 -> "Chờ chọn giờ tái khám";
            default -> "Không xác định";
        };
    }

    @Override
    @Transactional
// Huỷ booking: kiểm tra ownership, trạng thái hợp lệ, cập nhật cancel_count và currentSlots
    public void cancelBooking(String bookingId, String accountId, CancelBookingRequest request) {
        // Tìm booking, không tìm thấy thì báo lỗi
        Booking booking = bookingRepository.findByIdWithLock(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking"));

        // Kiểm tra ownership: booking phải thuộc account đang đăng nhập
        Account owner = booking.getPatientProfile().getAccount();
        if (owner == null || !accountId.equals(owner.getAccountId())) {
            throw new AccessDeniedException("Bạn không có quyền huỷ booking này");
        }

        // Cho phép huỷ khi PENDING(0), BOOKED(1) hoặc chờ chọn giờ tái khám (8):
        // bệnh nhân bỏ một buổi tái khám mà không cần huỷ cả kế hoạch điều trị
        int status = booking.getBookingStatus();
        if (status != 0 && status != 1 && status != 8) {
            throw new BadRequestException("Chỉ có thể huỷ lịch đang chờ, đã đặt hoặc đang chờ chọn giờ tái khám");
        }

        // CR-10 (BR-06): lịch đã gắn khung giờ phải huỷ trước giờ hẹn ít nhất 2 giờ.
        // Chỉ áp dụng khi bệnh nhân tự huỷ; lễ tân và admin huỷ qua luồng riêng, không bị giới hạn này.
        DoctorSchedule bookedSlot = booking.getDoctorSchedule();
        if (bookedSlot != null) {
            LocalDateTime slotStart = LocalDateTime.of(bookedSlot.getWorkDate(), bookedSlot.getStartTime());
            if (LocalDateTime.now().isAfter(slotStart.minusHours(MIN_CANCEL_HOURS_BEFORE_SLOT))) {
                throw new BadRequestException("Chỉ có thể huỷ lịch trước giờ hẹn ít nhất "
                        + MIN_CANCEL_HOURS_BEFORE_SLOT + " giờ. Vui lòng liên hệ phòng khám để được hỗ trợ.");
            }
        }

        // Tìm account để tăng cancel_count nếu cần
        Account account = accountRepository.findById(accountId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản"));

        // Chỉ tính lần huỷ khi lịch không phải tư vấn và đã gắn khung giờ.
        if (booking.getBookingType() != 0 && booking.getDoctorSchedule() != null) {
            account.setCancelCount(account.getCancelCount() + 1);
            accountRepository.save(account);
        }

        // Giảm currentSlots nếu booking có liên kết doctorSchedule
        if (status == 1 && booking.getDoctorSchedule() != null) {
            DoctorSchedule schedule = booking.getDoctorSchedule();
            if (schedule.getCurrentSlots() > 0) {
                schedule.setCurrentSlots(schedule.getCurrentSlots() - 1);
                // Nếu trước đó slot FULL (1), chuyển về AVAILABLE (0)
                if (schedule.getStatus() == 1) {
                    schedule.setStatus(0);
                }
                doctorScheduleRepository.save(schedule);
            }
        }

        // Cập nhật trạng thái booking thành CANCELLED (5)
        booking.setBookingStatus(5);
        booking.setCancelReason(request.getCancelReason());
        booking.setCancelledBy(account);
        booking.setCancelledAt(LocalDateTime.now());
        bookingRepository.save(booking);

        // Lưu lịch sử trạng thái
        BookingStatusHistory history = BookingStatusHistory.builder()
                .id(UUID.randomUUID().toString())
                .booking(booking)
                .oldStatus(status)
                .newStatus(5)
                .changedBy(account)
                .note("Bệnh nhân tự huỷ: " + request.getCancelReason())
                .build();
        bookingStatusHistoryRepository.save(history);

        // Gửi notification in-app cho bệnh nhân thông báo huỷ lịch thành công
        notificationService.createNotification(
                accountId,
                "Huỷ lịch hẹn thành công",
                String.format("Lịch hẹn mã %s đã được huỷ. Lý do: %s", booking.getBookingCode(), request.getCancelReason()),
                0,  // BOOKING type
                booking.getBookingId()
        );
        // Chỉ lịch đã gắn slot mới có mặt trong danh sách lễ tân.
        if (booking.getDoctorSchedule() != null) {
            bookingSsePublisher.publishArrivalsChanged(bookingId, booking.getBookingStatus(),
                    booking.getDoctorSchedule().getDoctor().getStaffId());
        }
    }

    // Lấy slot khả dụng cho dời lịch: kiểm tra ownership, ngày phải trong khung +/- 7 ngày,
    // trả về slot cùng bác sĩ của booking hiện tại trong ngày bệnh nhân chọn
    @Override
    public List<AvailableSlotResponse> getRescheduleSlots(String bookingId, String accountId, java.time.LocalDate workDate) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking"));

        Account owner = booking.getPatientProfile().getAccount();
        if (owner == null || !accountId.equals(owner.getAccountId())) {
            throw new AccessDeniedException("Bạn không có quyền xem slot của booking này");
        }
        if (booking.getSuggestedDate() == null) {
            throw new BadRequestException("Booking này không có ngày tái khám gợi ý");
        }

        LocalDate suggested = booking.getSuggestedDate();
        if (workDate.isBefore(suggested.minusDays(7)) || workDate.isAfter(suggested.plusDays(7))) {
            throw new BadRequestException("Ngày chọn phải nằm trong khoảng " + suggested.minusDays(7) + " đến " + suggested.plusDays(7));
        }

        // Booking tái khám chưa gắn slot (trạng thái 8 hoặc hẹn định kỳ) lấy bác sĩ theo kế hoạch điều trị
        String doctorStaffId = booking.getDoctorSchedule() != null
                ? booking.getDoctorSchedule().getDoctor().getStaffId()
                : resolvePlanDoctorId(booking);
        if (doctorStaffId == null) {
            throw new BadRequestException("Booking không có thông tin bác sĩ");
        }

        List<DoctorSchedule> slots = doctorScheduleRepository.findRescheduleAvailableSlots(doctorStaffId, workDate);
        return slots.stream()
                .map(ds -> AvailableSlotResponse.builder()
                        .doctorScheduleId(ds.getDoctorScheduleId())
                        .doctorStaffId(ds.getDoctor().getStaffId())
                        .doctorName(ds.getDoctor().getFullName())
                        .doctorAvatarUrl(ds.getDoctor().getAvatarUrl())
                        .workDate(ds.getWorkDate())
                        .startTime(ds.getStartTime())
                        .endTime(ds.getEndTime())
                        .remainingSlots(ds.getMaxSlots() - ds.getCurrentSlots())
                        .roomName(ds.getRoom() != null ? ds.getRoom().getRoomName() : null)
                        .serviceName(ds.getService().getServiceName())
                        .build())
                .collect(Collectors.toList());
    }

    // Dời lịch tái khám: kiểm tra ownership, ngày mới nằm trong suggested_date +/- 7 ngày,
    // slot mới còn chỗ, giảm current_slots slot cũ, tăng current_slots slot mới
    @Override
    @Transactional
    public BookingResponse rescheduleBooking(String bookingId, String accountId, RescheduleBookingRequest request) {
        Booking booking = bookingRepository.findByIdWithLock(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking"));

        // Kiểm tra quyền sở hữu
        Account owner = booking.getPatientProfile().getAccount();
        if (owner == null || !accountId.equals(owner.getAccountId())) {
            throw new AccessDeniedException("Bạn không có quyền dời lịch booking này");
        }

        // Cho dời khi booking đang PENDING(0), BOOKED(1) hoặc chờ chọn giờ tái khám PENDING_SLOT_SELECTION(8)
        int status = booking.getBookingStatus();
        if (status != 0 && status != 1 && status != 8) {
            throw new BadRequestException("Chỉ có thể dời lịch khi booking đang chờ xác nhận, đã xác nhận hoặc đang chờ chọn giờ");
        }

        // Booking phải có suggestedDate — tức là do hệ thống tạo tự động sau markSessionDone
        if (booking.getSuggestedDate() == null) {
            throw new BadRequestException("Booking này không có ngày tái khám gợi ý, không thể dời lịch");
        }

        DoctorSchedule currentSlot = booking.getDoctorSchedule();
        if (currentSlot == null) {
            // Booking tái khám chưa có slot: bệnh nhân chọn giờ lần đầu
            return assignFirstSlot(booking, accountId, request.getNewDoctorScheduleId());
        }
        String oldSlotId = currentSlot.getDoctorScheduleId();
        String newSlotId = request.getNewDoctorScheduleId();
        if (oldSlotId.equals(newSlotId)) {
            throw new BadRequestException("Slot mới phải khác slot hiện tại");
        }

        // Lock hai slot theo thứ tự ID ổn định để giảm nguy cơ deadlock
        String firstSlotId = oldSlotId.compareTo(newSlotId) < 0 ? oldSlotId : newSlotId;
        String secondSlotId = oldSlotId.compareTo(newSlotId) < 0 ? newSlotId : oldSlotId;
        DoctorSchedule firstLockedSlot = doctorScheduleRepository.findByIdWithLock(firstSlotId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy slot: " + firstSlotId));
        DoctorSchedule secondLockedSlot = doctorScheduleRepository.findByIdWithLock(secondSlotId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy slot: " + secondSlotId));
        DoctorSchedule oldSlot = firstLockedSlot.getDoctorScheduleId().equals(oldSlotId)
                ? firstLockedSlot : secondLockedSlot;
        DoctorSchedule newSlot = firstLockedSlot.getDoctorScheduleId().equals(newSlotId)
                ? firstLockedSlot : secondLockedSlot;

        // Chỉ nhận slot của bác sĩ phụ trách kế hoạch điều trị (CR-07), giống nhánh chọn giờ lần đầu
        String planDoctorId = resolvePlanDoctorId(booking);
        if (planDoctorId != null && !planDoctorId.equals(newSlot.getDoctor().getStaffId())) {
            throw new BadRequestException("Khung giờ được chọn không thuộc bác sĩ phụ trách kế hoạch điều trị");
        }

        // Validate ngày slot mới nằm trong suggested_date +/- 7 ngày
        LocalDate suggested = booking.getSuggestedDate();
        LocalDate newDate = newSlot.getWorkDate();
        if (newDate.isBefore(suggested.minusDays(7)) || newDate.isAfter(suggested.plusDays(7))) {
            throw new BadRequestException(
                    "Ngày khám mới phải nằm trong khoảng "
                    + suggested.minusDays(7) + " đến " + suggested.plusDays(7));
        }

        // Slot mới phải còn chỗ, đã được duyệt và đang active
        long newSlotReservations = bookingRepository.countReservationsByScheduleId(newSlot.getDoctorScheduleId());
        if (newSlotReservations >= newSlot.getMaxSlots()) {
            throw new ConflictException("Slot này đã đầy, vui lòng chọn slot khác");
        }
        if (newSlot.getConfirmStatus() != 2 || newSlot.getStatus() != 0 || !newSlot.isActive()) {
            throw new BadRequestException("Slot được chọn không khả dụng");
        }
        if (isSlotStarted(newSlot)) {
            throw new BadRequestException("Khung giờ này đã qua, vui lòng chọn khung giờ khác");
        }

        // Giảm current_slots của slot cũ nếu có
        // oldSlot luôn khác null vì được chọn từ hai slot đã khóa ở trên
        if (oldSlot.getCurrentSlots() > 0) {
            oldSlot.setCurrentSlots(oldSlot.getCurrentSlots() - 1);
            if (oldSlot.getStatus() == 1) {
                oldSlot.setStatus(0); // AVAILABLE trở lại
            }
            doctorScheduleRepository.save(oldSlot);
        }

        // Gán slot mới vào booking
        booking.setDoctorSchedule(newSlot);
        bookingRepository.save(booking);

        // Tăng current_slots của slot mới
        newSlot.setCurrentSlots(newSlot.getCurrentSlots() + 1);
        if (newSlot.getCurrentSlots() >= newSlot.getMaxSlots()) {
            newSlot.setStatus(1); // FULL
        }
        doctorScheduleRepository.save(newSlot);

        // Gửi notification xác nhận dời lịch thành công
        Account account = accountRepository.findById(accountId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản"));
        String newDateStr = newDate.format(DateTimeFormatter.ofPattern("dd/MM/yyyy"));
        Notification notification = Notification.builder()
                .notificationId(UUID.randomUUID().toString())
                .account(account)
                .title("Dời lịch tái khám thành công")
                .content(String.format(
                        "Lịch tái khám mã %s đã được dời sang ngày %s (%s). %s.",
                        booking.getBookingCode(), newDateStr,
                        newSlot.getStartTime(),
                        withDoctorTitle(newSlot.getDoctor().getFullName())))
                .notificationType(0)
                .referenceId(booking.getBookingId())
                .read(false)
                .build();
        notificationRepository.save(notification);
        notificationSsePublisher.publish(accountId);

        // Dời lịch có thể làm thay đổi kết quả của cả ngày cũ lẫn ngày mới.
        bookingSsePublisher.publishArrivalsChanged(bookingId, booking.getBookingStatus(),
                oldSlot.getDoctor().getStaffId(), newSlot.getDoctor().getStaffId());
        return mapToBookingResponse(booking);
    }

    // Gán slot lần đầu cho booking tái khám chưa có slot (trạng thái 8 hoặc hẹn định kỳ PENDING):
    // khoá slot mới, kiểm tra khung ngày gợi ý +/- 7, đúng bác sĩ phụ trách, còn chỗ, rồi chuyển sang BOOKED
    private BookingResponse assignFirstSlot(Booking booking, String accountId, String newSlotId) {
        if (newSlotId == null || newSlotId.isBlank()) {
            throw new BadRequestException("Vui lòng chọn khung giờ tái khám");
        }
        DoctorSchedule newSlot = doctorScheduleRepository.findByIdWithLock(newSlotId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy slot: " + newSlotId));

        // Chỉ nhận slot của bác sĩ phụ trách kế hoạch điều trị
        String planDoctorId = resolvePlanDoctorId(booking);
        if (planDoctorId != null && !planDoctorId.equals(newSlot.getDoctor().getStaffId())) {
            throw new BadRequestException("Khung giờ được chọn không thuộc bác sĩ phụ trách kế hoạch điều trị");
        }

        // Ngày slot phải nằm trong suggested_date +/- 7 ngày
        LocalDate suggested = booking.getSuggestedDate();
        LocalDate newDate = newSlot.getWorkDate();
        if (newDate.isBefore(suggested.minusDays(7)) || newDate.isAfter(suggested.plusDays(7))) {
            throw new BadRequestException(
                    "Ngày khám mới phải nằm trong khoảng "
                    + suggested.minusDays(7) + " đến " + suggested.plusDays(7));
        }

        // Slot phải còn chỗ, đã duyệt, đang active và chưa qua giờ
        long reservations = bookingRepository.countReservationsByScheduleId(newSlot.getDoctorScheduleId());
        if (reservations >= newSlot.getMaxSlots()) {
            throw new ConflictException("Slot này đã đầy, vui lòng chọn slot khác");
        }
        if (newSlot.getConfirmStatus() != 2 || newSlot.getStatus() != 0 || !newSlot.isActive()) {
            throw new BadRequestException("Slot được chọn không khả dụng");
        }
        if (isSlotStarted(newSlot)) {
            throw new BadRequestException("Khung giờ này đã qua, vui lòng chọn khung giờ khác");
        }

        Account account = accountRepository.findById(accountId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản"));

        // Gán slot và chuyển trạng thái sang BOOKED, ghi lịch sử nếu trạng thái thay đổi
        int oldStatus = booking.getBookingStatus();
        booking.setDoctorSchedule(newSlot);
        booking.setBookingStatus(1); // BOOKED
        bookingRepository.save(booking);
        if (oldStatus != 1) {
            bookingStatusHistoryRepository.save(BookingStatusHistory.builder()
                    .id(UUID.randomUUID().toString())
                    .booking(booking)
                    .oldStatus(oldStatus)
                    .newStatus(1)
                    .changedBy(account)
                    .note("Bệnh nhân chọn giờ tái khám")
                    .build());
        }

        newSlot.setCurrentSlots(newSlot.getCurrentSlots() + 1);
        if (newSlot.getCurrentSlots() >= newSlot.getMaxSlots()) {
            newSlot.setStatus(1); // FULL
        }
        doctorScheduleRepository.save(newSlot);

        // Thông báo xác nhận đã chọn giờ tái khám
        String newDateStr = newDate.format(DateTimeFormatter.ofPattern("dd/MM/yyyy"));
        notificationRepository.save(Notification.builder()
                .notificationId(UUID.randomUUID().toString())
                .account(account)
                .title("Đã chọn giờ tái khám")
                .content(String.format("Lịch tái khám mã %s vào ngày %s (%s) với %s.",
                        booking.getBookingCode(), newDateStr, newSlot.getStartTime(),
                        withDoctorTitle(newSlot.getDoctor().getFullName())))
                .notificationType(0)
                .referenceId(booking.getBookingId())
                .read(false)
                .build());
        notificationSsePublisher.publish(accountId);

        // Booking vừa có slot nên xuất hiện trong danh sách lịch đến khám của ngày mới
        bookingSsePublisher.publishArrivalsChanged(booking.getBookingId(), booking.getBookingStatus(),
                newSlot.getDoctor().getStaffId());
        return mapToBookingResponse(booking);
    }

    // Lấy staffId bác sĩ phụ trách từ kế hoạch điều trị gắn với booking (tái khám hoặc hẹn định kỳ)
    private String resolvePlanDoctorId(Booking booking) {
        TreatmentPlan plan = booking.getTreatmentPlan() != null
                ? booking.getTreatmentPlan() : booking.getSourceTreatmentPlan();
        if (plan == null || plan.getDoctor() == null) return null;
        return plan.getDoctor().getStaffId();
    }

}
