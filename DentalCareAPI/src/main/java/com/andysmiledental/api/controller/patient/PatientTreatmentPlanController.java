package com.andysmiledental.api.controller.patient;

import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.doctor.TreatmentPlanResponse;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.interfaces.patient.IPatientTreatmentPlanService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/patient/treatment-plans")
@RequiredArgsConstructor
public class PatientTreatmentPlanController {

    private final IPatientTreatmentPlanService patientTreatmentPlanService;

    // Lấy danh sách tất cả treatment plan của account hiện tại
    @GetMapping
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<ApiResponse<List<TreatmentPlanResponse>>> getMyPlans(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        List<TreatmentPlanResponse> result = patientTreatmentPlanService
                .getMyPlans(userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Thành công", result));
    }

    // Lấy chi tiết 1 treatment plan kèm sessions và payment schedules
    @GetMapping("/{planId}")
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<ApiResponse<TreatmentPlanResponse>> getPlanDetail(
            @PathVariable String planId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        TreatmentPlanResponse result = patientTreatmentPlanService
                .getPlanDetail(planId, userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Thành công", result));
    }
}

