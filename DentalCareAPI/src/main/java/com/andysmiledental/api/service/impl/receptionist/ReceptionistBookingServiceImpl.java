package com.andysmiledental.api.service.impl.receptionist;

import com.andysmiledental.api.dto.request.receptionist.EmergencyRescheduleRequest;
import com.andysmiledental.api.dto.response.PageResponse;
import com.andysmiledental.api.dto.response.booking.AvailableSlotResponse;
import com.andysmiledental.api.dto.response.booking.BookingDetailResponse;
import com.andysmiledental.api.dto.response.doctor.BookingTaskResponse;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.BookingStatusHistory;
import com.andysmiledental.api.entity.DoctorSchedule;
import com.andysmiledental.api.entity.Patient;
import com.andysmiledental.api.entity.PatientProfile;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.BookingRepository;
import com.andysmiledental.api.repository.BookingStatusHistoryRepository;
import com.andysmiledental.api.repository.DoctorScheduleRepository;
import com.andysmiledental.api.service.interfaces.receptionist.IReceptionistBookingService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ReceptionistBookingServiceImpl implements IReceptionistBookingService {

    private final BookingRepository bookingRepository;
    private final BookingStatusHistoryRepository bookingStatusHistoryRepository;
    private final DoctorScheduleRepository doctorScheduleRepository;

    /**
     * Lấy danh sách booking theo ngày (mặc định hôm nay) cho màn hình check-in của lễ tân.
     * Hỗ trợ lọc theo keyword (tên bệnh nhân / booking_code) và bookingStatus.
     * Tái dùng query findDoctorTaskList nhưng không lọc theo staffId (staffId = null).
     * Vì query hiện tại bắt buộc staffId, cần dùng searchBookings của Admin thay thế.
     */
    @Override
    @Transactional(readOnly = true)
    public PageResponse<BookingTaskResponse> getTodayBookings(
            LocalDate date,
            String keyword,
            Integer status,
            int page,
            int size
    ) {
        // Mặc định hôm nay nếu không truyền ngày
        LocalDate workDate = (date != null) ? date : LocalDate.now();

        // Chuẩn hoá keyword
        String normalizedKeyword = (keyword != null && !keyword.isBlank()) ? keyword.trim() : null;

        Pageable pageable = PageRequest.of(page, size);

        // patientName và bookingCode dùng chung 1 keyword: thử cả 2 trường
        Page<Booking> bookingPage = bookingRepository.searchBookings(
                status,
                normalizedKeyword,   // bookingCode
                normalizedKeyword,   // patientName
                workDate,
                pageable
        );

        Page<BookingTaskResponse> responsePage = bookingPage.map(this::mapToTaskResponse);
        return PageResponse.from(responsePage);
    }

    /**
     * Lễ tân check-in bệnh nhân: chuyển booking từ CONFIRMED(1) sang IN_PROGRESS(3).
     * Ghi nhận thời điểm checkedInAt và inProgressAt, lưu lịch sử trạng thái.
     * Bác sĩ không còn tự chuyển trạng thái này — chỉ lễ tân hoặc Admin mới được gọi endpoint này.
     */
    @Override
    @Transactional
    public BookingDetailResponse checkIn(String bookingId, String receptionistAccountId) {
        // Tìm booking, không có thì báo lỗi
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking: " + bookingId));

        // Chỉ cho phép check-in khi đang CONFIRMED(1)
        if (booking.getBookingStatus() != 1) {
            throw new BadRequestException(
                    "Chỉ có thể check-in booking đang CONFIRMED. " +
                    "Trạng thái hiện tại: " + booking.getBookingStatus()
            );
        }

        // Chỉ cho phép check-in đúng ngày khám — không được check-in trước hoặc sau ngày hẹn
        DoctorSchedule schedule = booking.getDoctorSchedule();
        if (schedule == null || !schedule.getWorkDate().equals(LocalDate.now())) {
            String ngayKham = schedule != null ? schedule.getWorkDate().toString() : "không xác định";
            throw new BadRequestException(
                    "Chỉ có thể check-in vào đúng ngày khám (" + ngayKham + "). Hôm nay là " + LocalDate.now() + "."
            );
        }

        // Ghi thời điểm check-in và chuyển sang CHECKED_IN(2)
        // inProgressAt chưa set ở đây — chỉ set khi bác sĩ bấm Tiếp nhận
        LocalDateTime now = LocalDateTime.now();
        booking.setCheckedInAt(now);
        booking.setBookingStatus(2);
        bookingRepository.save(booking);

        // Lưu lịch sử thay đổi trạng thái
        BookingStatusHistory history = BookingStatusHistory.builder()
        .id(UUID.randomUUID().toString())
        .booking(booking)
        .oldStatus(1)
        .newStatus(2)
        .note("Lễ tân check-in bệnh nhân (account: " + receptionistAccountId + ")")
        .build();
        bookingStatusHistoryRepository.save(history);

        return mapToDetailResponse(booking);
    }

    /**
     * Lấy danh sách slot còn chỗ cùng ngày cùng bác sĩ, trừ slot hiện tại — cho màn hình dời lịch khẩn cấp.
     * Chỉ cho phép booking đang CHECKED_IN(2) hoặc IN_PROGRESS(3) mới có thể dời lịch khẩn cấp.
     */
    @Override
    @Transactional(readOnly = true)
    public List<AvailableSlotResponse> getAvailableSlotsToday(String bookingId) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking: " + bookingId));

        // Chỉ cho phép khi booking đang CHECKED_IN(2) hoặc IN_PROGRESS(3)
        int status = booking.getBookingStatus();
        if (status != 2 && status != 3) {
            throw new BadRequestException(
                    "Chỉ có thể dời lịch khẩn cấp cho booking đang CHECKED_IN hoặc IN_PROGRESS."
            );
        }

        DoctorSchedule currentSchedule = booking.getDoctorSchedule();
        if (currentSchedule == null) {
            throw new BadRequestException("Booking này chưa gắn với slot bác sĩ.");
        }

        String doctorStaffId = currentSchedule.getDoctor().getStaffId();
        LocalDate workDate = currentSchedule.getWorkDate();
        String currentScheduleId = currentSchedule.getDoctorScheduleId();

        // Tìm slot còn chỗ cùng ngày cùng bác sĩ, loại trừ slot hiện tại
        List<DoctorSchedule> slots = doctorScheduleRepository.findAvailableSlotsForEmergencyReschedule(
                doctorStaffId, workDate, currentScheduleId
        );

        return slots.stream().map(ds -> AvailableSlotResponse.builder()
                .doctorScheduleId(ds.getDoctorScheduleId())
                .doctorStaffId(ds.getDoctor().getStaffId())
                .doctorName(ds.getDoctor().getFullName())
                .workDate(ds.getWorkDate())
                .startTime(ds.getStartTime())
                .remainingSlots(ds.getMaxSlots() - ds.getCurrentSlots())
                .roomName(ds.getRoom() != null ? ds.getRoom().getRoomName() : null)
                .serviceName(ds.getService() != null ? ds.getService().getServiceName() : null)
                .build()
        ).toList();
    }

    /**
     * Dời lịch khẩn cấp: chuyển booking sang slot mới cùng ngày cùng bác sĩ.
     * Bước 1: giảm current_slots slot cũ.
     * Bước 2: kiểm tra slot mới còn chỗ (pessimistic lock).
     * Bước 3: tăng current_slots slot mới, gán booking sang slot mới.
     * Bước 4: ghi lịch sử trạng thái.
     */
    @Override
    @Transactional
    public BookingDetailResponse emergencyReschedule(
            String bookingId,
            EmergencyRescheduleRequest request,
            String receptionistAccountId
    ) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking: " + bookingId));

        // Chỉ cho phép khi booking đang CHECKED_IN(2) hoặc IN_PROGRESS(3)
        int currentStatus = booking.getBookingStatus();
        if (currentStatus != 2 && currentStatus != 3) {
            throw new BadRequestException(
                    "Chỉ có thể dời lịch khẩn cấp cho booking đang CHECKED_IN hoặc IN_PROGRESS."
            );
        }

        DoctorSchedule oldSchedule = booking.getDoctorSchedule();
        if (oldSchedule == null) {
            throw new BadRequestException("Booking này chưa gắn với slot bác sĩ.");
        }

        // Không được dời sang chính slot đang giữ
        if (oldSchedule.getDoctorScheduleId().equals(request.getNewDoctorScheduleId())) {
            throw new BadRequestException("Slot mới phải khác slot hiện tại.");
        }

        // Lấy slot mới kèm pessimistic lock để tránh race condition
        DoctorSchedule newSchedule = doctorScheduleRepository.findByIdWithLock(request.getNewDoctorScheduleId())
                .orElseThrow(() -> new NotFoundException("Không tìm thấy slot: " + request.getNewDoctorScheduleId()));

        // Slot mới phải cùng ngày và cùng bác sĩ
        if (!newSchedule.getWorkDate().equals(oldSchedule.getWorkDate())) {
            throw new BadRequestException("Slot mới phải cùng ngày khám.");
        }
        if (!newSchedule.getDoctor().getStaffId().equals(oldSchedule.getDoctor().getStaffId())) {
            throw new BadRequestException("Slot mới phải cùng bác sĩ.");
        }

        // Kiểm tra slot mới còn chỗ
        if (newSchedule.getCurrentSlots() >= newSchedule.getMaxSlots()) {
            throw new ConflictException("Slot này đã đầy, vui lòng chọn slot khác.");
        }

        // Giảm current_slots slot cũ
        oldSchedule.setCurrentSlots(Math.max(0, oldSchedule.getCurrentSlots() - 1));
        doctorScheduleRepository.save(oldSchedule);

        // Tăng current_slots slot mới và gán booking sang slot mới
        newSchedule.setCurrentSlots(newSchedule.getCurrentSlots() + 1);
        doctorScheduleRepository.save(newSchedule);
        booking.setDoctorSchedule(newSchedule);
        bookingRepository.save(booking);

        // Ghi lịch sử dời lịch khẩn cấp
        BookingStatusHistory history = BookingStatusHistory.builder()
                .id(UUID.randomUUID().toString())
                .booking(booking)
                .oldStatus(currentStatus)
                .newStatus(currentStatus)
                .note("Lễ tân dời lịch khẩn cấp từ slot " + oldSchedule.getStartTime()
                        + " sang " + newSchedule.getStartTime()
                        + ". Lý do: " + request.getReason()
                        + " (account: " + receptionistAccountId + ")")
                .build();
        bookingStatusHistoryRepository.save(history);

        return mapToDetailResponse(booking);
    }

    // PRIVATE HELPERS

    /**
     * Map Booking entity sang BookingTaskResponse cho danh sách check-in.
     */
    private BookingTaskResponse mapToTaskResponse(Booking booking) {
        PatientProfile profile = booking.getPatientProfile();
        Patient patient = profile.getPatient();
        DoctorSchedule schedule = booking.getDoctorSchedule();

        return BookingTaskResponse.builder()
                .bookingId(booking.getBookingId())
                .bookingCode(booking.getBookingCode())
                .bookingStatus(booking.getBookingStatus())
                .bookingType(booking.getBookingType())
                .bookedAt(booking.getBookedAt())
                .checkedInAt(booking.getCheckedInAt())
                .paymentStatus(booking.getPaymentStatus())
                .paymentMethod(booking.getPaymentMethod())
                .scheduledDate(schedule != null ? schedule.getWorkDate() : null)
                .startTime(schedule != null ? schedule.getStartTime() : null)
                .serviceName(schedule != null && schedule.getService() != null
                        ? schedule.getService().getServiceName() : null)
                .roomName(schedule != null && schedule.getRoom() != null
                        ? schedule.getRoom().getRoomName() : null)
                .patientId(patient.getPatientId())
                .patientCode(patient.getPatientCode())
                .patientName(patient.getFullName())
                .patientPhone(patient.getPhoneNumber())
                .allergyNote(patient.getAllergyNote())
                .build();
    }

    /**
     * Map Booking entity sang BookingDetailResponse sau khi check-in.
     */
    private BookingDetailResponse mapToDetailResponse(Booking booking) {
        DoctorSchedule schedule = booking.getDoctorSchedule();
        PatientProfile profile = booking.getPatientProfile();
        Patient patient = profile.getPatient();

        return BookingDetailResponse.builder()
                .bookingId(booking.getBookingId())
                .bookingCode(booking.getBookingCode())
                .bookingStatus(booking.getBookingStatus())
                .bookingType(booking.getBookingType())
                .paymentStatus(booking.getPaymentStatus())
                .paymentMethod(booking.getPaymentMethod())
                .note(booking.getNote())
                .cancelReason(booking.getCancelReason())
                .bookedAt(booking.getBookedAt())
                .checkedInAt(booking.getCheckedInAt())
                .inProgressAt(booking.getInProgressAt())
                .completedAt(booking.getCompletedAt())
                .cancelledAt(booking.getCancelledAt())
                .doctorScheduleId(schedule != null ? schedule.getDoctorScheduleId() : null)
                .scheduledDate(schedule != null ? schedule.getWorkDate() : null)
                .startTime(schedule != null ? schedule.getStartTime() : null)
                .serviceName(schedule != null && schedule.getService() != null
                        ? schedule.getService().getServiceName() : null)
                .roomName(schedule != null && schedule.getRoom() != null
                        ? schedule.getRoom().getRoomName() : null)
                .doctorId(schedule != null ? schedule.getDoctor().getStaffId() : null)
                .doctorName(schedule != null ? schedule.getDoctor().getFullName() : null)
                .patientProfileId(profile.getPatientProfileId())
                .patientId(patient.getPatientId())
                .patientCode(patient.getPatientCode())
                .patientName(patient.getFullName())
                .patientPhone(patient.getPhoneNumber())
                .allergyNote(patient.getAllergyNote())
                .medicalHistory(patient.getMedicalHistory())
                .build();
    }
}
