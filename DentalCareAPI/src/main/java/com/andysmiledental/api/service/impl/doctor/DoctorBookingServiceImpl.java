package com.andysmiledental.api.service.impl.doctor;

import com.andysmiledental.api.dto.response.PageResponse;
import com.andysmiledental.api.dto.response.booking.BookingDetailResponse;
import com.andysmiledental.api.dto.response.doctor.BookingTaskResponse;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.BookingStatusHistory;
import com.andysmiledental.api.entity.DoctorSchedule;
import com.andysmiledental.api.entity.Patient;
import com.andysmiledental.api.entity.PatientProfile;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.BookingRepository;
import com.andysmiledental.api.repository.BookingStatusHistoryRepository;
import com.andysmiledental.api.repository.MedicalRecordRepository;
import com.andysmiledental.api.service.interfaces.doctor.IDoctorBookingService;
import com.andysmiledental.api.service.interfaces.shared.INotificationService;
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

@Service
@RequiredArgsConstructor
public class DoctorBookingServiceImpl implements IDoctorBookingService {

    private final BookingRepository bookingRepository;
    private final BookingStatusHistoryRepository bookingStatusHistoryRepository;
    private final MedicalRecordRepository medicalRecordRepository;
    private final INotificationService notificationService;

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
     * Tiếp nhận bệnh nhân: chuyển booking từ CONFIRMED(1) hoặc CHECKED_IN(2) sang IN_PROGRESS(3).
     * Ghi thời gian bắt đầu khám vào inProgressAt, lưu lịch sử trạng thái.
     */
    @Override
    @Transactional
    public BookingDetailResponse acceptBooking(String bookingId, String staffId) {
        // Tìm booking, không có thì báo lỗi
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking: " + bookingId));

        // Kiểm tra bác sĩ có quyền thấ với booking này không
        checkDoctorOwnership(booking, staffId, "tiếp nhận");

        // Chỉ tiếp nhận khi đang CONFIRMED(1) hoặc CHECKED_IN(2)
        int currentStatus = booking.getBookingStatus();
        if (currentStatus != 1 && currentStatus != 2) {
            throw new BadRequestException("Chỉ có thể tiếp nhận booking đang CONFIRMED hoặc CHECKED_IN");
        }

        // Chuyển sang IN_PROGRESS(3), ghi thời gian bắt đầu khám
        booking.setBookingStatus(3);
        booking.setInProgressAt(LocalDateTime.now());
        bookingRepository.save(booking);

        // Lưu lịch sử thay đổi trạng thái
        saveStatusHistory(booking, currentStatus, 3, "Bác sĩ tiếp nhận khám");

        return mapToDetailResponse(booking);
    }

    /**
     * Hoàn thành khám: chuyển booking từ IN_PROGRESS sang DONE.
     * - Nếu chưa có MedicalRecord và force=false → trả Map {"requiresConfirmation": true}
     *   FE dùng data này để hiển thị dialog xác nhận "Chưa có phiếu khám, vẫn tiếp tục?"
     * - Nếu force=true hoặc đã có MedicalRecord → cho DONE luôn
     * - Gửi notification in-app cho account của bệnh nhân sau khi DONE
     */
    @Override
    @Transactional
    public Map<String, Object> completeBooking(String bookingId, String staffId, boolean force) {
        // Tìm booking, không có thì báo lỗi
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking: " + bookingId));

        // Kiểm tra quyền sở hữu lịch
        checkDoctorOwnership(booking, staffId, "hoàn thành");

        // Booking phải đang IN_PROGRESS(3) mới được chuyển DONE
        if (booking.getBookingStatus() != 3) {
            throw new BadRequestException("Chỉ có thể hoàn thành booking đang IN_PROGRESS");
        }

        // Kiểm tra MedicalRecord — nếu chưa có và chưa force thì yêu cầu xác nhận từ FE
        boolean hasMedicalRecord = medicalRecordRepository.existsByBookingId(bookingId);
        if (!hasMedicalRecord && !force) {
            // Trả về signal cho FE hiển thị dialog xác nhận
            Map<String, Object> warning = new HashMap<>();
            warning.put("requiresConfirmation", true);
            warning.put("message", "Chưa có phiếu khám cho booking này. Bạn có chắc muốn hoàn thành không?");
            return warning;
        }

        // Chuyển sang DONE(4), ghi thời gian hoàn thành
        int oldStatus = booking.getBookingStatus();
        booking.setBookingStatus(4);
        booking.setCompletedAt(LocalDateTime.now());
        bookingRepository.save(booking);

        // Lưu lịch sử thay đổi trạng thái
        saveStatusHistory(booking, oldStatus, 4, "Bác sĩ hoàn thành khám");

        // Gửi notification cho bệnh nhân — lấy accountId qua patientProfile → account
        PatientProfile profile = booking.getPatientProfile();
        if (profile.getAccount() != null) {
            notificationService.createNotification(
                    profile.getAccount().getAccountId(),
                    "Hoàn thành khám",
                    "Buổi khám " + booking.getBookingCode() + " đã hoàn thành. Bạn có thể xem phiếu khám và đánh giá bác sĩ.",
                    0, // BOOKING
                    bookingId
            );
        }

        // Trả về map rỗng — FE kiểm tra requiresConfirmation == null/false để biết đã DONE
        Map<String, Object> result = new HashMap<>();
        result.put("done", true);
        result.put("bookingId", bookingId);
        result.put("completedAt", booking.getCompletedAt().toString());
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

        return BookingTaskResponse.builder()
                // Booking info
                .bookingId(booking.getBookingId())
                .bookingCode(booking.getBookingCode())
                .bookingStatus(booking.getBookingStatus())
                .bookingType(booking.getBookingType())
                .bookedAt(booking.getBookedAt())
                .checkedInAt(booking.getCheckedInAt())
                // Payment
                .paymentStatus(booking.getPaymentStatus())
                .paymentMethod(booking.getPaymentMethod())
                // Schedule info — schedule có thể null nếu CONSULTATION chưa gán
                .scheduledDate(schedule != null ? schedule.getWorkDate() : null)
                .startTime(schedule != null ? schedule.getStartTime() : null)
                .serviceName(schedule != null && schedule.getService() != null
                        ? schedule.getService().getServiceName() : null)
                .roomName(schedule != null && schedule.getRoom() != null
                        ? schedule.getRoom().getRoomName() : null)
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

