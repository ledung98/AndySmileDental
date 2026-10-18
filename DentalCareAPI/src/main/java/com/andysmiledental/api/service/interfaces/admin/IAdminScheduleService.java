package com.andysmiledental.api.service.interfaces.admin;

import com.andysmiledental.api.dto.request.admin.RejectScheduleRequest;
import com.andysmiledental.api.dto.response.admin.BulkApproveResultResponse;
import com.andysmiledental.api.dto.response.admin.DoctorWeeklyStatsResponse;
import com.andysmiledental.api.dto.response.admin.ScheduleWithBookingsResponse;
import com.andysmiledental.api.dto.response.doctor.DoctorScheduleResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.time.LocalDate;
import java.util.List;

public interface IAdminScheduleService {

    // Lấy danh sách lịch bác sĩ đang chờ duyệt (confirm_status = PENDING_CONFIRM), hỗ trợ filter tuỳ chọn theo ngày và khoa.
    // expiredOnly=false: mặc định chỉ lấy lịch còn hạn. expiredOnly=true: chỉ lấy lịch đã quá hạn để rà soát.
    Page<DoctorScheduleResponse> getPendingSchedules(LocalDate workDate, Integer departmentId, boolean expiredOnly, Pageable pageable);

    // Duyệt lịch bác sĩ: chuyển confirm_status từ PENDING_CONFIRM sang CONFIRMED
    DoctorScheduleResponse approveSchedule(String doctorScheduleId);

    // Duyệt hàng loạt nhiều lịch theo danh sách ID, mỗi bản ghi lỗi riêng không làm dừng cả batch.
    // Trả về số lượng duyệt thành công và danh sách ID bị lỗi (nếu có) để FE báo lại chính xác.
    BulkApproveResultResponse bulkApproveSchedules(List<String> doctorScheduleIds);

    // Từ chối hàng loạt nhiều lịch theo danh sách ID, dùng chung 1 lý do từ chối cho cả batch.
    // Mỗi bản ghi lỗi riêng không làm dừng cả batch, giống cơ chế bulkApproveSchedules.
    BulkApproveResultResponse bulkRejectSchedules(List<String> doctorScheduleIds, String rejectReason);

    // Từ chối lịch bác sĩ: chuyển confirm_status sang REJECTED, ghi lý do
    DoctorScheduleResponse rejectSchedule(String doctorScheduleId, RejectScheduleRequest request);

    // Lấy danh sách lịch làm việc của bác sĩ theo khoảng ngày — dùng cho calendar tuần/tháng
    List<DoctorScheduleResponse> getDoctorSchedulesByDateRange(String staffId, LocalDate fromDate, LocalDate toDate);

    // Lấy chi tiết một slot kèm danh sách booking bên trong — dùng khi Admin click vào slot trong calendar
    ScheduleWithBookingsResponse getScheduleWithBookings(String scheduleId);

    // Thống kê tổng quan của bác sĩ trong tuần — dùng cho tab Tổng quan
    DoctorWeeklyStatsResponse getDoctorWeeklyStats(String staffId, LocalDate fromDate, LocalDate toDate);
}
