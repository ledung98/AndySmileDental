package com.andysmiledental.api.service.interfaces.admin;
import com.andysmiledental.api.dto.request.admin.CancelBookingByAdminRequest;
import com.andysmiledental.api.dto.response.admin.BookingResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import java.time.LocalDate;
public interface IAdminBookingService {
    // Lấy danh sách booking với filter
    Page<BookingResponse> getAllBookings(Integer status, String bookingCode,
                                         String patientName, LocalDate workDate,
                                         Pageable pageable);
    // Lấy chi tiết một booking
    BookingResponse getBookingById(String bookingId);
    // Admin huỷ booking — không tăng cancel_count bệnh nhân
    void cancelBooking(String bookingId, CancelBookingByAdminRequest request, String adminAccountId);

    // Admin đánh dấu booking đã thanh toán
    void markPaidByAdmin(String bookingId);

    // Lấy danh sách booking của bác sĩ theo khoảng ngày, filter thêm status — dùng cho tab Lịch hẹn
    Page<BookingResponse> getBookingsByDoctor(String staffId, LocalDate fromDate, LocalDate toDate, Integer status, Pageable pageable);

    // Lấy danh sách booking của một bệnh nhân theo patientId với filter đầy đủ — dùng cho tab Lịch hẹn trang chi tiết bệnh nhân
    Page<BookingResponse> getBookingsByPatient(String patientId, Integer status, LocalDate fromDate, LocalDate toDate, Pageable pageable);
}
