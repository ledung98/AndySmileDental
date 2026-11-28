package com.andysmiledental.api.controller.receptionist;

import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.receptionist.*;
import com.andysmiledental.api.service.interfaces.receptionist.IReceptionistDashboardService;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/receptionist/dashboard")
@RequiredArgsConstructor
@PreAuthorize("hasRole('RECEPTIONIST')")
@Validated
public class ReceptionistDashboardController {

    private final IReceptionistDashboardService receptionistDashboardService;

    // Lấy các chỉ số hàng đợi vận hành trong ngày hiện tại.
    @GetMapping("/checkin-queue")
    public ResponseEntity<ApiResponse<ReceptionistCheckinQueueResponse>> getCheckinQueue() {
        return ResponseEntity.ok(ApiResponse.success("Lấy hàng đợi check-in thành công",
                receptionistDashboardService.getCheckinQueue()));
    }

    // Lấy số invoice và tổng tiền đang chờ lễ tân thu.
    @GetMapping("/cashier-summary")
    public ResponseEntity<ApiResponse<ReceptionistCashierSummaryResponse>> getCashierSummary() {
        return ResponseEntity.ok(ApiResponse.success("Lấy tóm tắt thu ngân thành công",
                receptionistDashboardService.getCashierSummary()));
    }

    // Lấy timeline lịch hẹn hôm nay cùng danh sách việc khẩn.
    @GetMapping("/today-timeline")
    public ResponseEntity<ApiResponse<ReceptionistTodayTimelineResponse>> getTodayTimeline() {
        return ResponseEntity.ok(ApiResponse.success("Lấy timeline hôm nay thành công",
                receptionistDashboardService.getTodayTimeline()));
    }

    // Lấy xu hướng DONE và NO_SHOW trong bảy ngày gần nhất.
    @GetMapping("/weekly-trend")
    public ResponseEntity<ApiResponse<ReceptionistWeeklyTrendResponse>> getWeeklyTrend() {
        return ResponseEntity.ok(ApiResponse.success("Lấy xu hướng tuần thành công",
                receptionistDashboardService.getWeeklyTrend()));
    }

    // Lấy phân bổ giờ cao điểm theo ba buổi trong bảy ngày gần nhất.
    @GetMapping("/peak-hours")
    public ResponseEntity<ApiResponse<ReceptionistPeakHoursResponse>> getPeakHours() {
        return ResponseEntity.ok(ApiResponse.success("Lấy thống kê giờ cao điểm thành công",
                receptionistDashboardService.getPeakHours()));
    }

    // Lấy danh sách invoice PENDING lâu nhất, giới hạn kích thước để giữ query nhẹ.
    @GetMapping("/pending-invoices")
    public ResponseEntity<ApiResponse<ReceptionistPendingInvoicesResponse>> getPendingInvoices(
            @RequestParam(defaultValue = "5") @Min(1) @Max(20) int limit) {
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách chờ thanh toán thành công",
                receptionistDashboardService.getPendingInvoices(limit)));
    }

    // Lấy số lịch đã đặt trên tổng số chỗ theo từng giờ trong ngày.
    @GetMapping("/hourly-capacity")
    public ResponseEntity<ApiResponse<ReceptionistHourlyCapacityResponse>> getHourlyCapacity() {
        return ResponseEntity.ok(ApiResponse.success("Lấy công suất theo giờ thành công",
                receptionistDashboardService.getHourlyCapacity()));
    }
}
