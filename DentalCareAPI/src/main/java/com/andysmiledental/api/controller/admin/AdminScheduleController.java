package com.andysmiledental.api.controller.admin;

import com.andysmiledental.api.dto.request.admin.BulkApproveScheduleRequest;
import com.andysmiledental.api.dto.request.admin.BulkRejectScheduleRequest;
import com.andysmiledental.api.dto.request.admin.RejectScheduleRequest;
import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.PageResponse;
import com.andysmiledental.api.dto.response.admin.BulkApproveResultResponse;
import com.andysmiledental.api.dto.response.admin.DoctorWeeklyStatsResponse;
import com.andysmiledental.api.dto.response.admin.ScheduleWithBookingsResponse;
import com.andysmiledental.api.dto.response.doctor.DoctorScheduleResponse;
import java.util.List;
import com.andysmiledental.api.service.interfaces.admin.IAdminScheduleService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/admin/schedules")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminScheduleController {

    private final IAdminScheduleService adminScheduleService;

    // Lấy danh sách lịch bác sĩ đang chờ duyệt, phân trang mặc định 10 bản ghi, hỗ trợ filter tuỳ chọn theo ngày và khoa.
    // expiredOnly=false (mặc định): chỉ hiện lịch còn hạn. expiredOnly=true: chỉ hiện lịch đã quá hạn ngày làm việc để Admin rà soát/từ chối.
    @GetMapping("/pending")
    public ResponseEntity<ApiResponse<PageResponse<DoctorScheduleResponse>>> getPendingSchedules(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate workDate,
            @RequestParam(required = false) Integer departmentId,
            @RequestParam(defaultValue = "false") boolean expiredOnly,
            @PageableDefault(size = 10) Pageable pageable) {

        Page<DoctorScheduleResponse> data = adminScheduleService.getPendingSchedules(workDate, departmentId, expiredOnly, pageable);
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách lịch chờ duyệt thành công", PageResponse.from(data)));
    }

    // Duyệt lịch bác sĩ theo ID
    @PatchMapping("/{id}/approve")
    public ResponseEntity<ApiResponse<DoctorScheduleResponse>> approveSchedule(
            @PathVariable String id) {

        DoctorScheduleResponse data = adminScheduleService.approveSchedule(id);
        return ResponseEntity.ok(ApiResponse.success("Duyệt lịch thành công", data));
    }

    // Duyệt hàng loạt nhiều lịch theo danh sách ID được FE gởi lên (từ checkbox tick chọn / tick all)
    @PatchMapping("/bulk-approve")
    public ResponseEntity<ApiResponse<BulkApproveResultResponse>> bulkApproveSchedules(
            @Valid @RequestBody BulkApproveScheduleRequest request) {

        BulkApproveResultResponse data = adminScheduleService.bulkApproveSchedules(request.getDoctorScheduleIds());
        return ResponseEntity.ok(ApiResponse.success("Duyệt hàng loạt thành công", data));
    }

    // Từ chối hàng loạt nhiều lịch theo danh sách ID, dùng chung 1 lý do từ chối cho cả batch
    @PatchMapping("/bulk-reject")
    public ResponseEntity<ApiResponse<BulkApproveResultResponse>> bulkRejectSchedules(
            @Valid @RequestBody BulkRejectScheduleRequest request) {

        BulkApproveResultResponse data = adminScheduleService.bulkRejectSchedules(request.getDoctorScheduleIds(), request.getRejectReason());
        return ResponseEntity.ok(ApiResponse.success("Từ chối hàng loạt thành công", data));
    }

    // Từ chối lịch bác sĩ theo ID, bắt buộc có lý do
    @PatchMapping("/{id}/reject")
    public ResponseEntity<ApiResponse<DoctorScheduleResponse>> rejectSchedule(
            @PathVariable String id,
            @Valid @RequestBody RejectScheduleRequest request) {

        DoctorScheduleResponse data = adminScheduleService.rejectSchedule(id, request);
        return ResponseEntity.ok(ApiResponse.success("Từ chối lịch thành công", data));
    }

    // Lấy danh sách lịch làm việc của một bác sĩ theo khoảng ngày — dùng cho calendar tuần/tháng trang chi tiết bác sĩ
    @GetMapping("/doctor/{staffId}")
    public ResponseEntity<ApiResponse<List<DoctorScheduleResponse>>> getDoctorSchedulesByDateRange(
            @PathVariable String staffId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate) {

        List<DoctorScheduleResponse> data = adminScheduleService.getDoctorSchedulesByDateRange(staffId, fromDate, toDate);
        return ResponseEntity.ok(ApiResponse.success("Lấy lịch làm việc thành công", data));
    }

    // Lấy chi tiết một slot kèm danh sách booking bên trong — Admin click vào slot trong calendar mở drawer
    @GetMapping("/{scheduleId}/with-bookings")
    public ResponseEntity<ApiResponse<ScheduleWithBookingsResponse>> getScheduleWithBookings(
            @PathVariable String scheduleId) {

        ScheduleWithBookingsResponse data = adminScheduleService.getScheduleWithBookings(scheduleId);
        return ResponseEntity.ok(ApiResponse.success("Lấy chi tiết slot thành công", data));
    }

    // Thống kê tổng quan của bác sĩ trong khoảng ngày — dùng cho tab Tổng quan trang chi tiết bác sĩ
    @GetMapping("/doctor/{staffId}/stats")
    public ResponseEntity<ApiResponse<DoctorWeeklyStatsResponse>> getDoctorWeeklyStats(
            @PathVariable String staffId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate) {

        DoctorWeeklyStatsResponse data = adminScheduleService.getDoctorWeeklyStats(staffId, fromDate, toDate);
        return ResponseEntity.ok(ApiResponse.success("Lấy thống kê bác sĩ thành công", data));
    }
}

