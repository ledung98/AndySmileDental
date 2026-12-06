package com.andysmiledental.api.service.interfaces.patient;

import com.andysmiledental.api.dto.request.booking.CancelBookingRequest;
import com.andysmiledental.api.dto.request.booking.CreateBookingRequest;
import com.andysmiledental.api.dto.request.booking.RescheduleBookingRequest;
import com.andysmiledental.api.dto.response.booking.AvailableDoctorResponse;
import com.andysmiledental.api.dto.response.booking.AvailableSlotResponse;
import com.andysmiledental.api.dto.response.booking.AvailabilitySummaryResponse;
import com.andysmiledental.api.dto.response.booking.BookingResponse;
import com.andysmiledental.api.dto.response.admin.DentalServiceResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.time.LocalDate;
import java.util.List;

public interface IPatientBookingService {

    List<DentalServiceResponse> getActiveServices();

    List<AvailableDoctorResponse> getAvailableDoctors(Integer serviceId, LocalDate workDate);

    List<AvailableSlotResponse> getAvailableSlots(Integer serviceId, LocalDate workDate, String doctorStaffId);

    // Tóm tắt số khung còn trống theo ngày trong khoảng [fromDate, toDate] cho dải ngày và lịch tháng
    AvailabilitySummaryResponse getAvailabilitySummary(Integer serviceId, LocalDate fromDate, LocalDate toDate,
                                                       String doctorStaffId);

    // Giờ khám còn chỗ của một bác sĩ trong N ngày tới (mọi dịch vụ), N bị chặn bởi cấu hình
    List<com.andysmiledental.api.dto.response.booking.DoctorUpcomingSlotResponse> getDoctorUpcomingSlots(
            String doctorStaffId, int days);

    // idempotencyKey có thể null: không có thì xử lý như trước, có thì gửi lại an toàn
    BookingResponse createBooking(CreateBookingRequest request, String accountId, String idempotencyKey);

    Page<BookingResponse> getMyBookings(String accountId, Integer status, Pageable pageable);

    // Huỷ booking: chỉ được huỷ khi PENDING hoặc BOOKED, bắt buộc có lý do
    void cancelBooking(String bookingId, String accountId, CancelBookingRequest request);

    // Lấy slot khả dụng cho dời lịch: kiểm tra ownership và trả về slot cùng bác sĩ trong ngày bệnh nhân chọn
    List<AvailableSlotResponse> getRescheduleSlots(String bookingId, String accountId, java.time.LocalDate workDate);

    // Dời lịch tái khám: ngày mới phải nằm trong suggested_date +/- 7 ngày, slot mới phải còn chỗ
    BookingResponse rescheduleBooking(String bookingId, String accountId, RescheduleBookingRequest request);
}
