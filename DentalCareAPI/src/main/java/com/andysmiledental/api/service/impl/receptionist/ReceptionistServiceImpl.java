package com.andysmiledental.api.service.impl.receptionist;

import com.andysmiledental.api.dto.request.receptionist.UnlockAccountRequest;
import com.andysmiledental.api.dto.request.receptionist.WalkInBookingRequest;
import com.andysmiledental.api.dto.request.receptionist.WalkInPatientRequest;
import com.andysmiledental.api.dto.response.booking.BookingResponse;
import com.andysmiledental.api.dto.response.receptionist.WalkInAvailableSlotResponse;
import com.andysmiledental.api.dto.response.receptionist.WalkInPatientSearchResult;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.AccountUnlockLog;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.BookingStatusHistory;
import com.andysmiledental.api.entity.DoctorSchedule;
import com.andysmiledental.api.entity.Patient;
import com.andysmiledental.api.entity.PatientProfile;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.AccountRepository;
import com.andysmiledental.api.repository.AccountUnlockLogRepository;
import com.andysmiledental.api.repository.BookingRepository;
import com.andysmiledental.api.repository.BookingStatusHistoryRepository;
import com.andysmiledental.api.repository.DoctorScheduleRepository;
import com.andysmiledental.api.repository.PatientProfileRepository;
import com.andysmiledental.api.repository.PatientRepository;
import com.andysmiledental.api.service.interfaces.receptionist.IReceptionistService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class ReceptionistServiceImpl implements IReceptionistService {

    private final PatientRepository patientRepository;
    private final PatientProfileRepository patientProfileRepository;
    private final DoctorScheduleRepository doctorScheduleRepository;
    private final BookingRepository bookingRepository;
    private final BookingStatusHistoryRepository bookingStatusHistoryRepository;
    private final AccountRepository accountRepository;
    private final AccountUnlockLogRepository accountUnlockLogRepository;

    /**
     * Tìm bệnh nhân theo tên, SĐT hoặc mã bệnh nhân, trả về tối đa 10 kết quả.
     * Mỗi kết quả kèm patientProfileId của profile SELF để dùng ngay cho bước tạo booking.
     * Nếu bệnh nhân chưa có profile SELF (trường hợp dữ liệu cũ) thì bỏ qua bệnh nhân đó.
     */
    @Override
    @Transactional(readOnly = true)
    public List<WalkInPatientSearchResult> searchPatients(String keyword) {
        if (keyword == null || keyword.isBlank()) {
            throw new BadRequestException("Vui lòng nhập từ khoá tìm kiếm");
        }

        return patientRepository.searchPatients(keyword.trim(),
                        org.springframework.data.domain.PageRequest.of(0, 10))
                .getContent()
                .stream()
                .map(this::mapToSearchResult)
                .filter(result -> result.getPatientProfileId() != null)
                .collect(Collectors.toList());
    }

    /**
     * Tạo mới bệnh nhân walk-in chưa có trong hệ thống.
     * Sinh patient_code theo format BN-YYYYMMDD-XXXX (tương tự booking_code).
     * Tạo PatientProfile SELF với account = null vì bệnh nhân walk-in chưa có tài khoản.
     */
    @Override
    @Transactional
    public WalkInPatientSearchResult createWalkInPatient(WalkInPatientRequest request) {
        // Sinh patient_code duy nhất theo ngày
        String dateStr = LocalDate.now().format(DateTimeFormatter.ofPattern("yyyyMMdd"));
        String codePrefix = "BN-" + dateStr + "-";
        long count = patientRepository.countByPatientCodeStartingWith(codePrefix);
        String patientCode = String.format("%s%04d", codePrefix, count + 1);

        Patient patient = Patient.builder()
                .patientId(UUID.randomUUID().toString())
                .patientCode(patientCode)
                .fullName(request.getFullName())
                .phoneNumber(request.getPhoneNumber())
                .gender(request.getGender())
                .dateOfBirth(request.getDateOfBirth())
                .allergyNote(request.getAllergyNote())
                .medicalHistory(request.getMedicalHistory())
                .deleted(false)
                .build();
        patientRepository.save(patient);

        // Tạo profile SELF không gắn tài khoản — đặc trưng của walk-in
        PatientProfile profile = PatientProfile.builder()
                .patientProfileId(UUID.randomUUID().toString())
                .patient(patient)
                .account(null)
                .relationshipType(0)    // SELF
                .self(true)
                .defaultProfile(true)
                .deleted(false)
                .build();
        patientProfileRepository.save(profile);

        return mapPatientToResult(patient, profile, false);
    }

    /**
     * Lấy danh sách slot khả dụng trong ngày cho walk-in.
     * Nới lỏng hơn patient: bao gồm cả slot confirmStatus=SELF(0) và CONFIRMED(2),
     * vì lễ tân biết bác sĩ đang có mặt ngay cả khi slot chưa qua duyệt admin.
     * Lọc thêm theo serviceId nếu được truyền.
     */
    @Override
    @Transactional(readOnly = true)
    public List<WalkInAvailableSlotResponse> getAvailableSlots(LocalDate workDate, Integer serviceId) {
        if (workDate == null) {
            workDate = LocalDate.now();
        }

        List<DoctorSchedule> slots = doctorScheduleRepository
                .findWalkInAvailableSlots(workDate, serviceId);

        return slots.stream()
                .map(ds -> WalkInAvailableSlotResponse.builder()
                        .doctorScheduleId(ds.getDoctorScheduleId())
                        .doctorStaffId(ds.getDoctor().getStaffId())
                        .doctorName(ds.getDoctor().getFullName())
                        .doctorAvatarUrl(ds.getDoctor().getAvatarUrl())
                        .departmentName(ds.getDoctor().getDepartment() != null
                                ? ds.getDoctor().getDepartment().getDepartmentName() : null)
                        .workDate(ds.getWorkDate())
                        .startTime(ds.getStartTime())
                        .remainingSlots(ds.getMaxSlots() - ds.getCurrentSlots())
                        .roomName(ds.getRoom() != null ? ds.getRoom().getRoomName() : null)
                        .serviceName(ds.getService().getServiceName())
                        .serviceId(ds.getService().getServiceId())
                        .confirmStatus(ds.getConfirmStatus())
                        .build())
                .collect(Collectors.toList());
    }

    /**
     * Tạo booking walk-in và set thẳng CHECKED_IN(2).
     * Kiểm tra bệnh nhân không có lịch đang xử lý trước khi tạo mới.
     * Dùng Pessimistic Write Lock khi lấy slot để tránh race condition với patient booking online đồng thời.
     */
    @Override
    @Transactional
    public BookingResponse createWalkInBooking(WalkInBookingRequest request, String receptionistAccountId) {
        // Tìm hồ sơ bệnh nhân
        PatientProfile profile = patientProfileRepository.findById(request.getPatientProfileId())
                .orElseThrow(() -> new NotFoundException("Không tìm thấy hồ sơ bệnh nhân"));

        if (profile.isDeleted()) {
            throw new BadRequestException("Hồ sơ bệnh nhân đã bị xoá trong hệ thống");
        }

        // Kiểm tra bệnh nhân đang có lịch hẹn chưa hoàn tất không
        // Các trạng thái chưa kết thúc: BOOKED(1), CHECKED_IN(2), IN_PROGRESS(3), WAITING_PAYMENT(7)
        // Một bệnh nhân chỉ được có 1 lịch đang xử lý tại một thời điểm
        long activeCount = bookingRepository.countActiveBookingByProfileStrict(profile.getPatientProfileId());
        if (activeCount > 0) {
            throw new ConflictException(
                "Bệnh nhân đang có lịch hẹn chưa hoàn tất. " +
                "Vui lòng xử lý dứt điểm lịch đang có trước khi tạo lịch mới."
            );
        }

        // Lấy slot kèm lock để tránh race condition với booking online
        DoctorSchedule schedule = doctorScheduleRepository
                .findByIdWithLock(request.getDoctorScheduleId())
                .orElseThrow(() -> new NotFoundException("Không tìm thấy slot lịch làm việc"));

        // Trigger lazy load trong cùng transaction đang giữ lock
        schedule.getDoctor().getStaffId();
        schedule.getService().getServiceId();
        if (schedule.getRoom() != null) schedule.getRoom().getRoomName();

        // Kiểm tra slot còn chỗ
        long reservationCount = bookingRepository.countReservationsByScheduleId(schedule.getDoctorScheduleId());
        if (reservationCount >= schedule.getMaxSlots()) {
            throw new ConflictException("Slot này đã đầy, vui lòng chọn slot khác");
        }
        if (!schedule.isActive()) {
            throw new BadRequestException("Slot đặt lịch này đã bị vô hiệu hoá");
        }

        // Tìm account của lễ tân để ghi lịch sử trạng thái
        Account receptionistAccount = accountRepository.findById(receptionistAccountId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản lễ tân"));

        // Sinh booking_code
        String dateStr = LocalDate.now().format(DateTimeFormatter.ofPattern("yyyyMMdd"));
        String prefix = "AND-" + dateStr + "-";
        String bookingCode = generateBookingCode(prefix);

        // Tạo booking với status CHECKED_IN(2) ngay, bỏ qua BOOKED vì bệnh nhân đang tại chỗ
        Booking booking = Booking.builder()
                .bookingId(UUID.randomUUID().toString())
                .doctorSchedule(schedule)
                .patientProfile(profile)
                .bookingCode(bookingCode)
                .bookingType(1)             // FIRST_TREATMENT — walk-in mặc định
                .bookingStatus(2)           // CHECKED_IN
                .paymentStatus(0)           // UNPAID
                .note(request.getNote())
                .bookedAt(LocalDateTime.now())
                .checkedInAt(LocalDateTime.now())
                .checkedInBy(receptionistAccount)
                .build();
        bookingRepository.save(booking);

        // Tăng currentSlots, cập nhật status nếu đầy
        schedule.setCurrentSlots(schedule.getCurrentSlots() + 1);
        if (schedule.getCurrentSlots() >= schedule.getMaxSlots()) {
            schedule.setStatus(1);  // FULL
        }
        doctorScheduleRepository.save(schedule);

        // Ghi lịch sử trạng thái — changedBy là lễ tân
        BookingStatusHistory history = BookingStatusHistory.builder()
                .id(UUID.randomUUID().toString())
                .booking(booking)
                .oldStatus(null)
                .newStatus(2)               // CHECKED_IN
                .changedBy(receptionistAccount)
                .note("Lễ tân tạo booking walk-in, bệnh nhân đã có mặt tại phòng khám")
                .build();
        bookingStatusHistoryRepository.save(history);

        return mapToBookingResponse(booking);
    }


//     Mở khóa tài khoản bị khóa do bỏ lịch liên tiếp.
//     Reset consecutive_noshow_count về 0, mở khóa, ghi log người thực hiện.
//     noshow_count giữ nguyên không đổi theo đúng quy định.

    @Override
    @Transactional
    public void unlockAccount(String accountId, UnlockAccountRequest request, String operatorAccountId) {
        Account target = accountRepository.findById(accountId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản cần mở khóa"));

        Account operator = accountRepository.findById(operatorAccountId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản người thực hiện"));

        if (!target.isLocked()) {
            throw new BadRequestException("Tài khoản này hiện không bị khóa");
        }

        // Mở khóa và reset counter liên tiếp, giữ nguyên noshow_count
        target.setLocked(false);
        target.setConsecutiveNoshowCount(0);
        target.setNoshowUnlockCount(target.getNoshowUnlockCount() + 1);
        accountRepository.save(target);

        // Ghi log ai mở, khi nào, lý do gì
        AccountUnlockLog unlockLog = AccountUnlockLog.builder()
                .id(UUID.randomUUID().toString())
                .account(target)
                .unlockedBy(operator)
                .reason(request.getReason())
                .build();
        accountUnlockLogRepository.save(unlockLog);
    }

    // PRIVATE HELPERS

    /**
     * Sinh booking_code an toàn với thử lại khi trùng — cùng logic với PatientBookingServiceImpl.
     */
    private String generateBookingCode(String prefix) {
        int maxRetry = 3;
        for (int attempt = 1; attempt <= maxRetry; attempt++) {
            long count = bookingRepository.countByBookingCodePrefix(prefix);
            String code = String.format("%s%04d", prefix, count + attempt);
            try {
                return code;
            } catch (DataIntegrityViolationException e) {
                log.warn("Mã lịch hẹn bị trùng, thử lại lần {}/{}", attempt, maxRetry);
                if (attempt == maxRetry) {
                    throw new ConflictException("Không thể sinh mã lịch hẹn duy nhất, vui lòng thử lại");
                }
            }
        }
        throw new ConflictException("Không thể sinh mã lịch hẹn sau nhiều lần thử");
    }

    /**
     * Map Patient sang WalkInPatientSearchResult.
     * Tự tìm profile SELF của bệnh nhân để lấy patientProfileId.
     */
    private WalkInPatientSearchResult mapToSearchResult(Patient patient) {
        List<PatientProfile> profiles = patientProfileRepository.findByPatient(patient);
        PatientProfile selfProfile = profiles.stream()
                .filter(p -> p.isSelf() && !p.isDeleted())
                .findFirst()
                .orElse(null);

        boolean hasAccount = selfProfile != null && selfProfile.getAccount() != null;

        return mapPatientToResult(patient, selfProfile, hasAccount);
    }

    /**
     * Map Patient + PatientProfile sang WalkInPatientSearchResult.
     */
    private WalkInPatientSearchResult mapPatientToResult(Patient patient, PatientProfile profile, boolean hasAccount) {
        return WalkInPatientSearchResult.builder()
                .patientId(patient.getPatientId())
                .patientCode(patient.getPatientCode())
                .fullName(patient.getFullName())
                .phoneNumber(patient.getPhoneNumber())
                .gender(patient.getGender())
                .dateOfBirth(patient.getDateOfBirth())
                .allergyNote(patient.getAllergyNote())
                .patientProfileId(profile != null ? profile.getPatientProfileId() : null)
                .hasAccount(hasAccount)
                .build();
    }

    /**
     * Map Booking sang BookingResponse — chỉ các trường cần thiết cho lễ tân xác nhận.
     */
    private BookingResponse mapToBookingResponse(Booking booking) {
        DoctorSchedule ds = booking.getDoctorSchedule();
        PatientProfile pp = booking.getPatientProfile();

        return BookingResponse.builder()
                .bookingId(booking.getBookingId())
                .bookingCode(booking.getBookingCode())
                .bookingType(booking.getBookingType())
                .bookingStatus(booking.getBookingStatus())
                .paymentStatus(booking.getPaymentStatus())
                .note(booking.getNote())
                .bookedAt(booking.getBookedAt())
                .checkedInAt(booking.getCheckedInAt())
                .createdAt(booking.getCreatedAt())
                .patientProfileId(pp != null ? pp.getPatientProfileId() : null)
                .patientName(pp != null && pp.getPatient() != null ? pp.getPatient().getFullName() : null)
                .doctorScheduleId(ds != null ? ds.getDoctorScheduleId() : null)
                .workDate(ds != null ? ds.getWorkDate() : null)
                .startTime(ds != null ? ds.getStartTime() : null)
                .doctorName(ds != null && ds.getDoctor() != null ? ds.getDoctor().getFullName() : null)
                .serviceName(ds != null && ds.getService() != null ? ds.getService().getServiceName() : null)
                .roomName(ds != null && ds.getRoom() != null ? ds.getRoom().getRoomName() : null)
                .build();
    }
}
