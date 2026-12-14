package com.andysmiledental.api.controller.admin;

import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.admin.AdminDashboardSummaryResponse;
import com.andysmiledental.api.dto.response.admin.AdminTodaySummaryResponse;
import com.andysmiledental.api.dto.response.admin.AdminRevenueSummaryResponse;
import com.andysmiledental.api.dto.response.admin.AdminPatientSummaryResponse;
import com.andysmiledental.api.dto.response.admin.AdminCompletionRateResponse;
import com.andysmiledental.api.dto.response.admin.DashboardResponse;
import com.andysmiledental.api.dto.response.admin.AdminRevenueByMonthResponse;
import com.andysmiledental.api.dto.response.admin.AdminBookingTrendResponse;
import com.andysmiledental.api.dto.response.admin.AdminTopServicesResponse;
import com.andysmiledental.api.dto.response.admin.AdminBookingTypeDistributionResponse;
import com.andysmiledental.api.dto.response.admin.AdminTopDoctorsResponse;
import com.andysmiledental.api.dto.response.admin.AdminPendingInvoicesResponse;
import com.andysmiledental.api.dto.response.admin.AdminRecentActivityResponse;
import com.andysmiledental.api.dto.response.admin.AdminActionItemsResponse;
import com.andysmiledental.api.dto.response.admin.AdminDoctorProductivityResponse;
import com.andysmiledental.api.dto.response.admin.AdminForwardCapacityResponse;
import com.andysmiledental.api.dto.response.admin.AdminOperationsTodayResponse;
import com.andysmiledental.api.dto.response.admin.AdminOverviewResponse;
import com.andysmiledental.api.dto.response.admin.AdminPeakHoursResponse;
import com.andysmiledental.api.dto.response.admin.AdminQualitySummaryResponse;
import org.springframework.format.annotation.DateTimeFormat;
import java.time.LocalDate;
import com.andysmiledental.api.dto.response.admin.AdminPendingSummaryResponse;
import com.andysmiledental.api.dto.response.admin.AdminServiceRevenueResponse;
import com.andysmiledental.api.dto.response.admin.AdminTreatmentSummaryResponse;
import com.andysmiledental.api.service.interfaces.admin.IAdminDashboardInsightService;
import com.andysmiledental.api.service.interfaces.admin.IAdminDashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.validation.annotation.Validated;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

@RestController
@RequestMapping("/api/admin/dashboard")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
@Validated
public class AdminDashboardController {

    private final IAdminDashboardService dashboardService;
    private final IAdminDashboardInsightService insightService;

    // Lấy toàn bộ dữ liệu dashboard: thống kê tổng quan, biểu đồ 7 ngày, top khoa, top bác sĩ
    @GetMapping
    public ResponseEntity<ApiResponse<DashboardResponse>> getDashboard() {
        DashboardResponse data = dashboardService.getDashboard();
        return ResponseEntity.ok(ApiResponse.success("Lấy dữ liệu dashboard thành công", data));
    }

    // Lấy bốn nhóm chỉ số chính để hiển thị các thẻ đầu trang dashboard admin.
    @GetMapping("/summary")
    public ResponseEntity<ApiResponse<AdminDashboardSummaryResponse>> getSummary() {
        AdminDashboardSummaryResponse data = dashboardService.getSummary();
        return ResponseEntity.ok(ApiResponse.success("Lấy tổng quan dashboard admin thành công", data));
    }

    // Lấy số liệu lịch hẹn và check-in hôm nay cho stat card Admin.
    @GetMapping("/today-summary")
    public ResponseEntity<ApiResponse<AdminTodaySummaryResponse>> getTodaySummary() {
        return ResponseEntity.ok(ApiResponse.success("Lấy tổng quan lịch hẹn hôm nay thành công",
                dashboardService.getTodaySummary()));
    }

    // Lấy doanh thu Invoice PAID tháng này và tháng trước cho stat card Admin.
    @GetMapping("/revenue-summary")
    public ResponseEntity<ApiResponse<AdminRevenueSummaryResponse>> getRevenueSummary() {
        return ResponseEntity.ok(ApiResponse.success("Lấy tổng quan doanh thu thành công",
                dashboardService.getRevenueSummary()));
    }

    // Lấy số hồ sơ bệnh nhân mới tháng này và tháng trước cho stat card Admin.
    @GetMapping("/patient-summary")
    public ResponseEntity<ApiResponse<AdminPatientSummaryResponse>> getPatientSummary() {
        return ResponseEntity.ok(ApiResponse.success("Lấy tổng quan bệnh nhân mới thành công",
                dashboardService.getPatientSummary()));
    }

    // Lấy tỷ lệ hoàn thành và số lịch no-show đã có kết quả đến hết ngày hôm qua.
    @GetMapping("/completion-rate")
    public ResponseEntity<ApiResponse<AdminCompletionRateResponse>> getCompletionRate() {
        return ResponseEntity.ok(ApiResponse.success("Lấy tỷ lệ hoàn thành lịch hẹn thành công",
                dashboardService.getCompletionRate()));
    }

    // Lấy doanh thu PAID của đủ mười hai tháng trong năm được yêu cầu.
    @GetMapping("/revenue-by-month")
    public ResponseEntity<ApiResponse<AdminRevenueByMonthResponse>> getRevenueByMonth(
            @RequestParam @Min(2000) @Max(2100) int year) {
        return ResponseEntity.ok(ApiResponse.success("Lấy doanh thu theo tháng thành công",
                dashboardService.getRevenueByMonth(year)));
    }

    // Lấy xu hướng lịch hẹn theo ba nhóm trạng thái của các ngày gần nhất.
    @GetMapping("/booking-trend")
    public ResponseEntity<ApiResponse<AdminBookingTrendResponse>> getBookingTrend(
            @RequestParam(defaultValue = "7") @Min(1) @Max(31) int days,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        // Có from hoặc to thì lấy theo khoảng ngày (tối đa 366 ngày), bỏ qua days
        if (from != null || to != null) {
            return ResponseEntity.ok(ApiResponse.success("Lấy xu hướng lịch hẹn thành công",
                    dashboardService.getBookingTrendInRange(from, to)));
        }
        return ResponseEntity.ok(ApiResponse.success("Lấy xu hướng lịch hẹn thành công",
                dashboardService.getBookingTrend(days)));
    }

    // Lấy danh sách dịch vụ có nhiều booking nhất trong tháng hiện tại.
    @GetMapping("/top-services")
    public ResponseEntity<ApiResponse<AdminTopServicesResponse>> getTopServices(
            @RequestParam(defaultValue = "current") String month,
            @RequestParam(defaultValue = "5") @Min(1) @Max(20) int limit) {
        return ResponseEntity.ok(ApiResponse.success("Lấy top dịch vụ thành công",
                dashboardService.getTopServices(month, limit)));
    }

    // Lấy phân bổ booking theo loại cho biểu đồ donut dashboard.
    @GetMapping("/booking-type-distribution")
    public ResponseEntity<ApiResponse<AdminBookingTypeDistributionResponse>> getBookingTypeDistribution() {
        return ResponseEntity.ok(ApiResponse.success("Lấy phân bổ loại booking thành công",
                dashboardService.getBookingTypeDistribution()));
    }

    // Lấy các bác sĩ có doanh thu Invoice PAID cao nhất. Có from và to thì lấy theo khoảng ngày đó,
    // không có thì giữ hành vi cũ là tháng hiện tại (tham số month).
    @GetMapping("/top-doctors")
    public ResponseEntity<ApiResponse<AdminTopDoctorsResponse>> getTopDoctors(
            @RequestParam(defaultValue = "current") String month,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "5") @Min(1) @Max(20) int limit) {
        if (from != null || to != null) {
            return ResponseEntity.ok(ApiResponse.success("Lấy top bác sĩ thành công",
                    dashboardService.getTopDoctorsInRange(from, to, limit)));
        }
        return ResponseEntity.ok(ApiResponse.success("Lấy top bác sĩ thành công",
                dashboardService.getTopDoctors(month, limit)));
    }

    // Lấy tổng quan kỳ [from, to] so với kỳ trước cùng số ngày, kèm xu hướng theo ngày cho biểu đồ đường.
    @GetMapping("/overview")
    public ResponseEntity<ApiResponse<AdminOverviewResponse>> getOverview(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(ApiResponse.success("Lấy tổng quan theo kỳ thành công",
                insightService.getOverview(from, to)));
    }

    // Lấy năng suất từng bác sĩ trong kỳ, không kèm doanh thu.
    @GetMapping("/doctor-productivity")
    public ResponseEntity<ApiResponse<AdminDoctorProductivityResponse>> getDoctorProductivity(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(ApiResponse.success("Lấy năng suất bác sĩ theo kỳ thành công",
                insightService.getDoctorProductivity(from, to)));
    }

    // Lấy chất lượng và thanh toán của kỳ: hồ sơ chưa hoàn tất, đánh giá thấp, phương thức thanh toán.
    @GetMapping("/quality-summary")
    public ResponseEntity<ApiResponse<AdminQualitySummaryResponse>> getQualitySummary(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(ApiResponse.success("Lấy chất lượng và thanh toán theo kỳ thành công",
                insightService.getQualitySummary(from, to)));
    }

    // Lấy invoice PENDING gần nhất để Admin theo dõi công nợ đang chờ thu.
    @GetMapping("/pending-invoices")
    public ResponseEntity<ApiResponse<AdminPendingInvoicesResponse>> getPendingInvoices(
            @RequestParam(defaultValue = "5") @Min(1) @Max(20) int limit) {
        return ResponseEntity.ok(ApiResponse.success("Lấy invoice chờ thu thành công",
                dashboardService.getPendingInvoices(limit)));
    }

    // Lấy feed hoạt động mới nhất gồm booking, thanh toán, khóa tài khoản và no-show.
    @GetMapping("/recent-activity")
    public ResponseEntity<ApiResponse<AdminRecentActivityResponse>> getRecentActivity(
            @RequestParam(defaultValue = "10") @Min(1) @Max(50) int limit) {
        return ResponseEntity.ok(ApiResponse.success("Lấy hoạt động gần đây thành công",
                dashboardService.getRecentActivity(limit)));
    }

    // Lấy tình hình vận hành hôm nay: lịch theo trạng thái và phòng đang có ca khám.
    @GetMapping("/operations-today")
    public ResponseEntity<ApiResponse<AdminOperationsTodayResponse>> getOperationsToday() {
        return ResponseEntity.ok(ApiResponse.success("Lấy tình hình vận hành hôm nay thành công",
                insightService.getOperationsToday()));
    }

    // Lấy tổng hoá đơn đang chờ thu và số hoá đơn chờ quá ngưỡng giờ.
    @GetMapping("/pending-summary")
    public ResponseEntity<ApiResponse<AdminPendingSummaryResponse>> getPendingSummary() {
        return ResponseEntity.ok(ApiResponse.success("Lấy tổng hoá đơn chờ thu thành công",
                insightService.getPendingSummary()));
    }

    // Lấy số lịch hẹn theo thứ và giờ trong số tuần gần nhất cho heatmap giờ cao điểm.
    @GetMapping("/peak-hours")
    public ResponseEntity<ApiResponse<AdminPeakHoursResponse>> getPeakHours(
            @RequestParam(defaultValue = "4") @Min(1) @Max(12) int weeks) {
        return ResponseEntity.ok(ApiResponse.success("Lấy giờ cao điểm thành công",
                insightService.getPeakHours(weeks)));
    }

    // Lấy doanh thu đã thu theo dịch vụ trong tháng hiện tại.
    @GetMapping("/service-revenue")
    public ResponseEntity<ApiResponse<AdminServiceRevenueResponse>> getServiceRevenue(
            @RequestParam(defaultValue = "6") @Min(1) @Max(20) int limit) {
        return ResponseEntity.ok(ApiResponse.success("Lấy doanh thu theo dịch vụ thành công",
                insightService.getServiceRevenue(limit)));
    }

    // Lấy mức lấp đầy lịch của các ngày sắp tới, bắt đầu từ ngày mai.
    @GetMapping("/forward-capacity")
    public ResponseEntity<ApiResponse<AdminForwardCapacityResponse>> getForwardCapacity(
            @RequestParam(defaultValue = "7") @Min(1) @Max(14) int days) {
        return ResponseEntity.ok(ApiResponse.success("Lấy mức lấp đầy lịch sắp tới thành công",
                insightService.getForwardCapacity(days)));
    }

    // Lấy tổng quan kế hoạch điều trị dài hạn và các buổi tái khám sắp tới.
    @GetMapping("/treatment-summary")
    public ResponseEntity<ApiResponse<AdminTreatmentSummaryResponse>> getTreatmentSummary(
            @RequestParam(defaultValue = "3") @Min(1) @Max(10) int limit) {
        return ResponseEntity.ok(ApiResponse.success("Lấy tổng quan điều trị dài hạn thành công",
                insightService.getTreatmentSummary(limit)));
    }

    // Lấy các đầu việc Admin cần xử lý ngay.
    @GetMapping("/action-items")
    public ResponseEntity<ApiResponse<AdminActionItemsResponse>> getActionItems() {
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách việc cần xử lý thành công",
                insightService.getActionItems()));
    }
}
