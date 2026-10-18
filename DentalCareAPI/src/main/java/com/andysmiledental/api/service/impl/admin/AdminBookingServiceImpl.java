package com.andysmiledental.api.service.impl.admin;
import com.andysmiledental.api.dto.request.admin.CancelBookingByAdminRequest;
import com.andysmiledental.api.dto.response.admin.BookingResponse;
import com.andysmiledental.api.entity.*;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.*;
import com.andysmiledental.api.service.interfaces.admin.IAdminBookingService;
import com.andysmiledental.api.service.interfaces.shared.INotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;
@Service
@RequiredArgsConstructor
public class AdminBookingServiceImpl implements IAdminBookingService {
    private final BookingRepository bookingRepository;
    private final AccountRepository accountRepository;
    private final BookingStatusHistoryRepository bookingStatusHistoryRepository;
    private final DoctorScheduleRepository doctorScheduleRepository;
    private final INotificationService notificationService;
    // Lấy danh sách booking toàn hệ thống, hỗ trợ lọc theo status / bookingCode / tên bệnh nhân / ngày khám
    @Override
    public Page<BookingResponse> getAllBookings(Integer status, String bookingCode,
                                                String patientName, LocalDate workDate,
                                                Pageable pageable) {
        return bookingRepository.searchBookings(status, bookingCode, patientName, workDate, pageable)
                .map(this::toResponse);
    }
    // Lấy chi tiết một booking theo ID
    @Override
    public BookingResponse getBookingById(String bookingId) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking: " + bookingId));
        return toResponse(booking);
    }
    // Admin huỷ booking: không được huỷ DONE(4) và NO_SHOW(6), không tăng cancel_count bệnh nhân
    // Giảm current_slots nếu booking đang CONFIRMED(1) hoặc CHECKED_IN(2)
    @Override
    @Transactional
    public void cancelBooking(String bookingId, CancelBookingByAdminRequest request, String adminAccountId) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking: " + bookingId));
        int currentStatus = booking.getBookingStatus();
        // Không cho huỷ booking đã DONE hoặc NO_SHOW
        if (currentStatus == 4 || currentStatus == 6) {
            throw new BadRequestException("Không thể huỷ booking ở trạng thái DONE hoặc NO_SHOW");
        }
        Account adminAccount = accountRepository.findById(adminAccountId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản admin"));
        // Lưu lịch sử thay đổi trạng thái
        BookingStatusHistory history = BookingStatusHistory.builder()
                .id(UUID.randomUUID().toString())
                .booking(booking)
                .oldStatus(currentStatus)
                .newStatus(5)
                .changedBy(adminAccount)
                .note("Admin huỷ: " + request.getCancelReason())
                .build();
        bookingStatusHistoryRepository.save(history);
        // Giảm current_slots nếu booking đang CONFIRMED(1) hoặc CHECKED_IN(2)
        if ((currentStatus == 1 || currentStatus == 2) && booking.getDoctorSchedule() != null) {
            DoctorSchedule schedule = booking.getDoctorSchedule();
            if (schedule.getCurrentSlots() > 0) {
                schedule.setCurrentSlots(schedule.getCurrentSlots() - 1);
                if (schedule.getStatus() == 1) {
                    schedule.setStatus(0);
                }
                doctorScheduleRepository.save(schedule);
            }
        }
        // Cập nhật trạng thái booking — KHÔNG tăng cancel_count bệnh nhân (Admin huỷ)
        booking.setBookingStatus(5);
        booking.setCancelReason(request.getCancelReason());
        booking.setCancelledBy(adminAccount);
        booking.setCancelledAt(LocalDateTime.now());
        bookingRepository.save(booking);
    }
    // Admin đánh dấu booking đã thanh toán — bypass ownership, booking phải đang DONE(4)
    @Override
    @Transactional
    public void markPaidByAdmin(String bookingId) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking: " + bookingId));
        // Chỉ cho phép đánh dấu PAID khi booking đã DONE
        if (booking.getBookingStatus() != 4) {
            throw new BadRequestException("Chỉ được đánh dấu thanh toán khi booking đã hoàn thành (DONE)");
        }
        // Kiểm tra đã thanh toán chưa
        if (booking.getPaymentStatus() == 1) {
            throw new BadRequestException("Booking này đã được thanh toán trước đó");
        }
        booking.setPaymentStatus(1);
        bookingRepository.save(booking);
        // Gửi notification cho bệnh nhân
        PatientProfile profile = booking.getPatientProfile();
        if (profile.getAccount() != null) {
            notificationService.createNotification(
                    profile.getAccount().getAccountId(),
                    "Xác nhận thanh toán",
                    "Booking " + booking.getBookingCode() + " đã được xác nhận thanh toán.",
                    2, // PAYMENT
                    bookingId
            );
        }
    }
    // Lấy danh sách booking của bác sĩ theo khoảng ngày và filter status — dùng cho tab Lịch hẹn trong trang chi tiết bác sĩ
    @Override
    public Page<BookingResponse> getBookingsByDoctor(String staffId, LocalDate fromDate, LocalDate toDate, Integer status, Pageable pageable) {
        return bookingRepository.findByDoctorAndDateRange(staffId, fromDate, toDate, status, pageable)
                .map(this::toResponse);
    }

    // Lấy danh sách booking của một bệnh nhân theo patientId với filter status và khoảng ngày
    @Override
    public Page<BookingResponse> getBookingsByPatient(String patientId, Integer status, LocalDate fromDate, LocalDate toDate, Pageable pageable) {
        return bookingRepository.findByPatientId(patientId, status, fromDate, toDate, pageable)
                .map(this::toResponse);
    }

    // Chuyển Booking entity sang BookingResponse DTO
    private BookingResponse toResponse(Booking booking) {
        PatientProfile profile = booking.getPatientProfile();
        Patient patient = profile.getPatient();
        String doctorName = null;
        String serviceName = null;
        LocalDate workDate = null;
        java.time.LocalTime startTime = null;
        java.time.LocalTime endTime = null;
        if (booking.getDoctorSchedule() != null) {
            DoctorSchedule ds = booking.getDoctorSchedule();
            doctorName = ds.getDoctor() != null ? ds.getDoctor().getFullName() : null;
            serviceName = ds.getService() != null ? ds.getService().getServiceName() : null;
            workDate = ds.getWorkDate();
            startTime = ds.getStartTime();
            endTime = ds.getEndTime();
        }
        String cancelledByName = null;
        if (booking.getCancelledBy() != null) {
            Staff staff = booking.getCancelledBy().getStaff();
            cancelledByName = staff != null ? staff.getFullName() : booking.getCancelledBy().getPhoneNumber();
        }
        return BookingResponse.builder()
                .bookingId(booking.getBookingId())
                .bookingCode(booking.getBookingCode())
                .patientProfileId(profile.getPatientProfileId())
                .patientId(patient.getPatientId())
                .patientName(patient.getFullName())
                .patientPhone(patient.getPhoneNumber())
                .doctorName(doctorName)
                .serviceName(serviceName)
                .workDate(workDate)
                .startTime(startTime)
                .endTime(endTime)
                .bookingType(booking.getBookingType())
                .bookingTypeLabel(toBookingTypeLabel(booking.getBookingType()))
                .bookingStatus(booking.getBookingStatus())
                .bookingStatusLabel(toBookingStatusLabel(booking.getBookingStatus()))
                .paymentStatus(booking.getPaymentStatus())
                .paymentStatusLabel(booking.getPaymentStatus() == 1 ? "Đã thanh toán" : "Chưa thanh toán")
                .note(booking.getNote())
                .cancelReason(booking.getCancelReason())
                .cancelledByName(cancelledByName)
                .bookedAt(booking.getBookedAt())
                .checkedInAt(booking.getCheckedInAt())
                .inProgressAt(booking.getInProgressAt())
                .completedAt(booking.getCompletedAt())
                .cancelledAt(booking.getCancelledAt())
                .createdAt(booking.getCreatedAt())
                .build();
    }
    private String toBookingTypeLabel(Integer type) {
        if (type == null) return null;
        return switch (type) {
            case 0 -> "Tư vấn";
            case 1 -> "Điều trị lần đầu";
            case 2 -> "Tái khám";
            default -> "Không xác định";
        };
    }
    private String toBookingStatusLabel(Integer status) {
        if (status == null) return null;
        return switch (status) {
            case 0 -> "Chờ xác nhận";
            case 1 -> "Đã xác nhận";
            case 2 -> "Đã check-in";
            case 3 -> "Đang khám";
            case 4 -> "Hoàn thành";
            case 5 -> "Đã huỷ";
            case 6 -> "Không đến";
            default -> "Không xác định";
        };
    }
}

