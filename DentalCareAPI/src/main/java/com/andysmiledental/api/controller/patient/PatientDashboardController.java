package com.andysmiledental.api.controller.patient;

import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.patient.*;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.interfaces.patient.IPatientDashboardService;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/patient/dashboard")
@RequiredArgsConstructor
@PreAuthorize("hasRole('PATIENT')")
@Validated
public class PatientDashboardController {

    private final IPatientDashboardService patientDashboardService;

    // Lấy lịch hẹn tiếp theo và stat mini theo account lấy từ JWT.
    @GetMapping("/next-booking")
    public ResponseEntity<ApiResponse<PatientNextBookingResponse>> getNextBooking(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        return ResponseEntity.ok(ApiResponse.success("Lấy lịch hẹn tiếp theo thành công",
                patientDashboardService.getNextBooking(userDetails.getAccountId())));
    }

    // Lấy danh sách kế hoạch điều trị ACTIVE của các hồ sơ thuộc account hiện tại.
    @GetMapping("/active-plans")
    public ResponseEntity<ApiResponse<PatientActivePlansResponse>> getActivePlans(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        return ResponseEntity.ok(ApiResponse.success("Lấy kế hoạch điều trị đang theo thành công",
                patientDashboardService.getActivePlans(userDetails.getAccountId())));
    }

    // Lấy lịch sử khám DONE gần nhất, giới hạn số dòng để giữ response dashboard nhẹ.
    @GetMapping("/recent-history")
    public ResponseEntity<ApiResponse<PatientRecentHistoryResponse>> getRecentHistory(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestParam(defaultValue = "3") @Min(1) @Max(20) int limit) {
        return ResponseEntity.ok(ApiResponse.success("Lấy lịch sử khám gần đây thành công",
                patientDashboardService.getRecentHistory(userDetails.getAccountId(), limit)));
    }

    // Lấy việc cần làm, lời dặn bác sĩ và lịch theo từng hồ sơ của account đang đăng nhập.
    @GetMapping("/insights")
    public ResponseEntity<ApiResponse<PatientDashboardInsightsResponse>> getInsights(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        return ResponseEntity.ok(ApiResponse.success("Lấy dữ liệu bổ sung dashboard thành công",
                patientDashboardService.getInsights(userDetails.getAccountId())));
    }
}
