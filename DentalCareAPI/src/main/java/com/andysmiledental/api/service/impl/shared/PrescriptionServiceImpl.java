package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.dto.request.prescription.PrescriptionRequest;
import com.andysmiledental.api.dto.response.prescription.PrescriptionResponse;
import com.andysmiledental.api.dto.response.prescription.RecentPrescriptionResponse;
import com.andysmiledental.api.entity.*;
import com.andysmiledental.api.exception.*;
import com.andysmiledental.api.repository.*;
import com.andysmiledental.api.service.PrescriptionService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class PrescriptionServiceImpl implements PrescriptionService {
    private static final String STALE_MESSAGE = "Đơn thuốc vừa được sửa ở nơi khác, hãy tải lại trước khi lưu";
    private final BookingRepository bookingRepository;
    private final MedicalRecordRepository medicalRecordRepository;
    private final PrescriptionRepository prescriptionRepository;
    private final PrescriptionItemRepository prescriptionItemRepository;
    private final PrescriptionPdfBuilder pdfBuilder;

    // Bác sĩ chỉ xem đơn thuộc lịch của mình.
    @Override
    @Transactional(readOnly = true)
    public PrescriptionResponse getForDoctor(String bookingId, String staffId) {
        Booking booking = findBooking(bookingId);
        checkDoctor(booking, staffId);
        return findResponse(bookingId);
    }

    // Khóa ca trước khi đọc đơn để hai tab và thao tác hoàn tất ca được tuần tự hóa.
    @Override
    @Transactional
    public PrescriptionResponse save(String bookingId, String staffId, PrescriptionRequest request) {
        Booking booking = lockedBooking(bookingId);
        checkDoctor(booking, staffId);
        checkEditable(booking);
        if (request == null) throw new BadRequestException("Cần nhập thông tin đơn thuốc");
        validate(request);
        Prescription existing = prescriptionRepository.findByBooking_BookingId(bookingId).orElse(null);
        checkToken(existing, request.updatedAt());
        MedicalRecord record = medicalRecordRepository.findByBookingId(bookingId)
                .orElseThrow(() -> new BadRequestException("Cần điền chẩn đoán ở phiếu khám trước khi kê đơn"));
        String diagnosis = !blank(record.getFinalDiagnosis()) ? record.getFinalDiagnosis().trim()
                : !blank(record.getInitialDiagnosis()) ? record.getInitialDiagnosis().trim() : null;
        if (diagnosis == null) throw new BadRequestException("Cần điền chẩn đoán ở phiếu khám trước khi kê đơn");

        Prescription prescription = existing == null ? Prescription.builder()
                .booking(booking).doctor(booking.getDoctorSchedule().getDoctor())
                .patientProfile(booking.getPatientProfile()).items(new ArrayList<>()).build() : existing;
        prescription.setDiagnosis(diagnosis);
        prescription.setAdvice(blank(request.advice()) ? null : request.advice().trim());
        LocalDateTime now = LocalDateTime.now().truncatedTo(ChronoUnit.MICROS);
        LocalDateTime old = prescription.getUpdatedAt();
        prescription.setUpdatedAt(old != null && !now.isAfter(old) ? old.plusNanos(1_000) : now);
        prescription.getItems().clear();
        for (int i = 0; i < request.items().size(); i++) {
            PrescriptionRequest.Item item = request.items().get(i);
            prescription.getItems().add(PrescriptionItem.builder()
                    .prescription(prescription).medicineName(item.medicineName().trim())
                    .dosage(item.dosage().trim()).morning(item.morning()).noon(item.noon())
                    .afternoon(item.afternoon()).evening(item.evening()).days(item.days())
                    .quantity(blank(item.quantity()) ? null : item.quantity().trim())
                    .note(blank(item.note()) ? null : item.note().trim()).sortOrder(i).build());
        }
        Prescription saved = prescriptionRepository.saveAndFlush(prescription);
        return toResponse(saved);
    }

    // Xóa đơn sau khi khóa ca và xác nhận token mới nhất.
    @Override
    @Transactional
    public void delete(String bookingId, String staffId, LocalDateTime updatedAt) {
        Booking booking = lockedBooking(bookingId);
        checkDoctor(booking, staffId);
        checkEditable(booking);
        Prescription prescription = prescriptionRepository.findByBooking_BookingId(bookingId).orElse(null);
        checkToken(prescription, updatedAt);
        if (prescription != null) prescriptionRepository.delete(prescription);
    }

    // Chuẩn hóa ký tự đặc biệt của ILIKE để gợi ý theo nội dung gõ thật.
    @Override
    @Transactional(readOnly = true)
    public List<String> medicineNames(String keyword) {
        if (blank(keyword)) return List.of();
        String escaped = keyword.trim().replace("\\", "\\\\").replace("%", "\\%")
                .replace("_", "\\_");
        return prescriptionItemRepository.findDistinctMedicineNames(escaped);
    }

    // Map DTO trong transaction vì booking và danh sách thuốc được nạp lười.
    @Override
    @Transactional(readOnly = true)
    public List<RecentPrescriptionResponse> recent(String staffId) {
        return prescriptionRepository.findTop5ByDoctor_StaffIdOrderByUpdatedAtDesc(staffId).stream()
                .map(p -> new RecentPrescriptionResponse(p.getCreatedAt(),
                        p.getBooking().getDoctorSchedule() == null ? null
                                : p.getBooking().getDoctorSchedule().getService().getServiceName(),
                        p.getDiagnosis(), p.getAdvice(), toItems(p))).toList();
    }

    // Lễ tân xem đơn, ca chưa có đơn trả data null.
    @Override
    @Transactional(readOnly = true)
    public PrescriptionResponse getForReceptionist(String bookingId) {
        findBooking(bookingId);
        return findResponse(bookingId);
    }

    // Bệnh nhân chỉ được xem ca thuộc hồ sơ gắn với tài khoản mình.
    @Override
    @Transactional(readOnly = true)
    public PrescriptionResponse getForPatient(String bookingId, String accountId) {
        Booking booking = findBooking(bookingId);
        checkPatient(booking, accountId);
        return findResponse(bookingId);
    }

    // Lễ tân tải PDF khi ca đã có đơn.
    @Override
    @Transactional(readOnly = true)
    public byte[] pdfForReceptionist(String bookingId) {
        findBooking(bookingId);
        return pdfBuilder.build(findPrescription(bookingId));
    }

    // Kiểm tra quyền bệnh nhân trước khi đọc nội dung PDF.
    @Override
    @Transactional(readOnly = true)
    public byte[] pdfForPatient(String bookingId, String accountId) {
        checkPatient(findBooking(bookingId), accountId);
        return pdfBuilder.build(findPrescription(bookingId));
    }

    // Đọc ca có khóa ghi trước mọi thao tác chỉnh đơn.
    private Booking lockedBooking(String bookingId) {
        return bookingRepository.findByIdWithLock(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy lịch hẹn"));
    }

    // Đọc ca để kiểm tra quyền ở các yêu cầu chỉ xem.
    private Booking findBooking(String bookingId) {
        return bookingRepository.findById(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy lịch hẹn"));
    }

    // Áp dụng cùng quyền sở hữu DoctorSchedule của màn hình khám.
    private void checkDoctor(Booking booking, String staffId) {
        DoctorSchedule schedule = booking.getDoctorSchedule();
        if (schedule == null || schedule.getDoctor() == null || staffId == null
                || !staffId.equals(schedule.getDoctor().getStaffId())) {
            throw new AccessDeniedException("Bạn không có quyền xem hoặc sửa đơn thuốc của ca này");
        }
    }

    // Đơn chỉ được chỉnh trong ca đang khám hoặc chờ thu tiền.
    private void checkEditable(Booking booking) {
        if (booking.getBookingStatus() == null ||
                (booking.getBookingStatus() != 3 && booking.getBookingStatus() != 7)) {
            throw new BadRequestException("Ca khám đã kết thúc, đơn thuốc chỉ được xem");
        }
    }

    // Chặn tab cũ và lần lưu đầu tiên thứ hai khi đơn đã xuất hiện.
    private void checkToken(Prescription existing, LocalDateTime updatedAt) {
        if ((existing == null && updatedAt != null) || (existing != null
                && (updatedAt == null || !existing.getUpdatedAt().equals(updatedAt)))) {
            throw new ConflictException(STALE_MESSAGE);
        }
    }

    // Kiểm tra giới hạn đúng theo cột dữ liệu trước khi ghi.
    private void validate(PrescriptionRequest request) {
        if (request.items() == null || request.items().isEmpty() || request.items().size() > 30)
            throw new BadRequestException("Đơn thuốc cần có từ 1 đến 30 dòng thuốc");
        if (request.advice() != null && request.advice().length() > 2000)
            throw new BadRequestException("Lời dặn tối đa 2000 ký tự");
        for (PrescriptionRequest.Item item : request.items()) {
            if (item == null || blank(item.medicineName()) || item.medicineName().trim().length() > 255)
                throw new BadRequestException("Tên thuốc không hợp lệ hoặc quá 255 ký tự");
            if (blank(item.dosage()) || item.dosage().trim().length() > 100)
                throw new BadRequestException("Liều mỗi lần không hợp lệ hoặc quá 100 ký tự");
            if (!item.morning() && !item.noon() && !item.afternoon() && !item.evening())
                throw new BadRequestException("Mỗi thuốc cần chọn ít nhất một buổi uống");
            if (item.days() != null && (item.days() < 1 || item.days() > 365))
                throw new BadRequestException("Số ngày dùng thuốc phải từ 1 đến 365");
            if (item.quantity() != null && item.quantity().trim().length() > 50)
                throw new BadRequestException("Số lượng thuốc tối đa 50 ký tự");
            if (item.note() != null && item.note().trim().length() > 255)
                throw new BadRequestException("Ghi chú thuốc tối đa 255 ký tự");
        }
    }

    // Dùng chung cách nhận diện chuỗi rỗng cho dữ liệu nhập.
    private boolean blank(String value) { return value == null || value.isBlank(); }

    // Lấy đơn đã có để in, thiếu đơn trả lỗi rõ cho người dùng.
    private Prescription findPrescription(String bookingId) {
        return prescriptionRepository.findByBooking_BookingId(bookingId)
                .orElseThrow(() -> new NotFoundException("Ca khám chưa có đơn thuốc"));
    }

    // Map đơn hoặc trả null cho màn hình chưa kê.
    private PrescriptionResponse findResponse(String bookingId) {
        return prescriptionRepository.findByBooking_BookingId(bookingId).map(this::toResponse).orElse(null);
    }

    // Kiểm tra tài khoản sở hữu hồ sơ của ca khám.
    private void checkPatient(Booking booking, String accountId) {
        if (booking.getPatientProfile().getAccount() == null || accountId == null ||
                !accountId.equals(booking.getPatientProfile().getAccount().getAccountId())) {
            throw new AccessDeniedException("Bạn không có quyền xem lịch hẹn này");
        }
    }

    // Chỉ trả các trường phục vụ xem đơn, không trả entity.
    private PrescriptionResponse toResponse(Prescription p) {
        return new PrescriptionResponse(p.getPrescriptionId(), p.getBooking().getBookingId(),
                p.getBooking().getBookingCode(), p.getDiagnosis(), p.getAdvice(),
                p.getCreatedAt(), p.getUpdatedAt(), toItems(p));
    }

    // Giữ nguyên thứ tự dòng thuốc khi tạo response.
    private List<PrescriptionResponse.Item> toItems(Prescription p) {
        return p.getItems().stream().map(i -> new PrescriptionResponse.Item(i.getPrescriptionItemId(),
                i.getMedicineName(), i.getDosage(), i.isMorning(), i.isNoon(), i.isAfternoon(),
                i.isEvening(), i.getDays(), i.getQuantity(), i.getNote(), i.getSortOrder())).toList();
    }
}
