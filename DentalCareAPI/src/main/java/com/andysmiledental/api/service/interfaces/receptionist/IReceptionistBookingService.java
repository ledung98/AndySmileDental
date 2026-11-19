package com.andysmiledental.api.service.interfaces.receptionist;

import com.andysmiledental.api.dto.request.receptionist.EmergencyRescheduleRequest;
import com.andysmiledental.api.dto.request.receptionist.CancelAfterCheckInRequest;
import com.andysmiledental.api.dto.request.receptionist.TransferDoctorRequest;
import com.andysmiledental.api.dto.response.PageResponse;
import com.andysmiledental.api.dto.response.booking.BookingDetailResponse;
import com.andysmiledental.api.dto.response.doctor.BookingTaskResponse;
import com.andysmiledental.api.dto.response.booking.AvailableSlotResponse;

import java.time.LocalDate;
import java.util.List;

public interface IReceptionistBookingService {

    // Lấy danh sách booking hôm nay (hoặc theo ngày chỉ định), hỗ trợ lọc keyword và status
    PageResponse<BookingTaskResponse> getTodayBookings(
            LocalDate date,
            String keyword,
            Integer status,
            int page,
            int size
    );

    // Check-in bệnh nhân: chuyển booking CONFIRMED(1) → CHECKED_IN(2)
    BookingDetailResponse checkIn(String bookingId, String receptionistAccountId, String idempotencyKey);

    // Lấy danh sách slot còn chỗ cùng ngày cùng bác sĩ cho màn hình dời lịch khẩn cấp
    List<AvailableSlotResponse> getAvailableSlotsToday(String bookingId);

    // Dời lịch khẩn cấp: chuyển booking sang slot khác cùng ngày, điều chỉnh current_slots cả 2 slot
    BookingDetailResponse emergencyReschedule(String bookingId, EmergencyRescheduleRequest request, String receptionistAccountId);

    // Đưa bệnh nhân rời khỏi hàng đợi sau check-in, giữ lại dấu thời gian check-in để audit.
    BookingDetailResponse cancelAfterCheckIn(String bookingId, CancelAfterCheckInRequest request,
                                             String receptionistAccountId, String idempotencyKey);

    // Chuyển booking hợp lệ sang lịch của bác sĩ khác và bảo vệ retry bằng idempotency.
    BookingDetailResponse transferDoctor(String bookingId, TransferDoctorRequest request,
                                         String actorAccountId, String idempotencyKey);
}
