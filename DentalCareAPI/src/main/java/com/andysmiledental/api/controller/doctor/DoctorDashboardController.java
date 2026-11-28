package com.andysmiledental.api.controller.doctor;

import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.doctor.*;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.interfaces.doctor.IDoctorDashboardService;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/doctor/dashboard")
@RequiredArgsConstructor
@PreAuthorize("hasRole('DOCTOR')")
@Validated
public class DoctorDashboardController {

    private final IDoctorDashboardService doctorDashboardService;

    // Lấy bốn chỉ số đầu trang theo tài khoản bác sĩ đang đăng nhập.
    @GetMapping("/today-stats")
    public ResponseEntity<ApiResponse<DoctorTodayStatsResponse>> getTodayStats(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        return ResponseEntity.ok(ApiResponse.success("Lấy thống kê hôm nay thành công",
                doctorDashboardService.getTodayStats(resolveStaffId(userDetails))));
    }

    // Lấy danh sách bệnh nhân có lịch hôm nay để FE polling định kỳ.
    @GetMapping("/today-patients")
    public ResponseEntity<ApiResponse<DoctorTodayPatientsResponse>> getTodayPatients(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách bệnh nhân hôm nay thành công",
                doctorDashboardService.getTodayPatients(resolveStaffId(userDetails))));
    }

    // Lấy số kế hoạch đang theo dõi và số lịch tái khám trong bảy ngày tới.
    @GetMapping("/treatment-summary")
    public ResponseEntity<ApiResponse<DoctorTreatmentSummaryResponse>> getTreatmentSummary(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        return ResponseEntity.ok(ApiResponse.success("Lấy tóm tắt kế hoạch điều trị thành công",
                doctorDashboardService.getTreatmentSummary(resolveStaffId(userDetails))));
    }

    // Lấy thống kê DONE, CANCELLED và NO_SHOW cho số tuần gần nhất.
    @GetMapping("/weekly-stats")
    public ResponseEntity<ApiResponse<DoctorWeeklyStatsResponse>> getWeeklyStats(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestParam(defaultValue = "4") @Min(1) @Max(12) int weeks) {
        return ResponseEntity.ok(ApiResponse.success("Lấy thống kê theo tuần thành công",
                doctorDashboardService.getWeeklyStats(resolveStaffId(userDetails), weeks)));
    }

    // Lấy phân bổ loại booking trong tháng hiện tại của bác sĩ.
    @GetMapping("/service-distribution")
    public ResponseEntity<ApiResponse<DoctorServiceDistributionResponse>> getServiceDistribution(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        return ResponseEntity.ok(ApiResponse.success("Lấy phân bổ dịch vụ thành công",
                doctorDashboardService.getServiceDistribution(resolveStaffId(userDetails))));
    }

    // Lấy danh sách session tái khám gần nhất đã có scheduled booking.
    @GetMapping("/upcoming-sessions")
    public ResponseEntity<ApiResponse<DoctorUpcomingSessionsResponse>> getUpcomingSessions(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestParam(defaultValue = "14") @Min(1) @Max(90) int days,
            @RequestParam(defaultValue = "5") @Min(1) @Max(20) int limit) {
        return ResponseEntity.ok(ApiResponse.success("Lấy lịch tái khám sắp tới thành công",
                doctorDashboardService.getUpcomingSessions(resolveStaffId(userDetails), days, limit)));
    }

    // Lấy staffId duy nhất từ principal JWT, không nhận từ request để tránh xem dữ liệu bác sĩ khác.
    private String resolveStaffId(CustomUserDetails userDetails) {
        String staffId = userDetails.getStaffId();
        if (staffId == null) throw new AccessDeniedException("Tài khoản chưa được gắn với hồ sơ bác sĩ");
        return staffId;
    }

    // Lấy khung giờ hôm nay, việc còn dở và chỉ số cá nhân của bác sĩ đang đăng nhập.
    @GetMapping("/insights")
    public ResponseEntity<ApiResponse<DoctorInsightsResponse>> getInsights(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        return ResponseEntity.ok(ApiResponse.success("Lấy dữ liệu bổ sung dashboard thành công",
                doctorDashboardService.getInsights(resolveStaffId(userDetails))));
    }
}
