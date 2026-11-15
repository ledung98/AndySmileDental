package com.andysmiledental.api.service.interfaces.doctor;

import com.andysmiledental.api.dto.response.PageResponse;
import com.andysmiledental.api.dto.response.booking.BookingDetailResponse;
import com.andysmiledental.api.dto.response.doctor.BookingTaskResponse;
import com.andysmiledental.api.dto.request.doctor.CompleteWithoutChargeRequest;

import java.time.LocalDate;
import java.util.Map;

public interface IDoctorBookingService {

    /**
     * Lấy danh sách booking task list của bác sĩ theo ngày làm việc.
     * Mặc định là hôm nay nếu date không được truyền vào.
     * Hỗ trợ lọc theo bookingStatus và keyword (tên bệnh nhân hoặc booking_code).
     */
    PageResponse<BookingTaskResponse> getDoctorTaskList(
            String staffId,
            LocalDate date,
            Integer status,
            String keyword,
            int page,
            int size
    );

    /**
     * Xem chi tiết một booking cụ thể.
     * Bác sĩ chỉ được xem booking thuộc lịch của chính mình.
     */
    BookingDetailResponse getBookingDetail(String bookingId, String staffId);

    /**
     * Tiếp nhận bệnh nhân: chuyển booking từ CONFIRMED hoặc CHECKED_IN sang IN_PROGRESS.
     * Bác sĩ chỉ được tiếp nhận booking thuộc lịch của chính mình.
     */
    BookingDetailResponse acceptBooking(String bookingId, String staffId);

    /**
     * Hoàn thành khám: chuyển booking từ IN_PROGRESS sang DONE.
     * Nếu chưa có MedicalRecord và force=false → trả về Map {"requiresConfirmation": true}
     * để FE hiển thị dialog xác nhận.
     * Nếu force=true → cho DONE luôn dù không có MedicalRecord.
     * Gửi notification in-app cho bệnh nhân sau khi DONE.
     */
    Map<String, Object> completeBooking(String bookingId, String staffId, boolean force);

    /** Hoàn tất ca không thu sau khi hồ sơ chuyên môn đạt điều kiện tối thiểu. */
    Map<String, Object> completeWithoutCharge(String bookingId,
                                              String staffId,
                                              CompleteWithoutChargeRequest request);

}
