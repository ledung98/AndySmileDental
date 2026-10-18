package com.andysmiledental.api.controller.doctor;

import com.andysmiledental.api.dto.request.doctor.AddTreatmentSessionRequest;
import com.andysmiledental.api.dto.request.doctor.CreateTreatmentPlanRequest;
import com.andysmiledental.api.dto.request.doctor.MarkSessionDoneRequest;
import com.andysmiledental.api.dto.request.doctor.ScheduleFollowUpRequest;
import com.andysmiledental.api.dto.request.doctor.UpdateTreatmentSessionRequest;
import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.doctor.TreatmentPlanResponse;
import com.andysmiledental.api.dto.response.doctor.TreatmentSessionResponse;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.interfaces.shared.ITreatmentPlanService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/doctor/treatment-plans")
@RequiredArgsConstructor
@PreAuthorize("hasRole('DOCTOR')")
public class DoctorTreatmentPlanController {

    private final ITreatmentPlanService treatmentPlanService;

    // Tạo kế hoạch điều trị mới (BRACES hoặc IMPLANT)
    @PostMapping
    public ResponseEntity<ApiResponse<TreatmentPlanResponse>> createTreatmentPlan(
            @Valid @RequestBody CreateTreatmentPlanRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        TreatmentPlanResponse response = treatmentPlanService.createTreatmentPlan(
                request, userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Tạo kế hoạch điều trị thành công", response));
    }

    // Lấy danh sách kế hoạch điều trị của bác sĩ đang đăng nhập
    @GetMapping
    public ResponseEntity<ApiResponse<List<TreatmentPlanResponse>>> getMyTreatmentPlans(
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        List<TreatmentPlanResponse> response = treatmentPlanService.getMyTreatmentPlans(
                userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách kế hoạch điều trị thành công", response));
    }

    // Lấy danh sách kế hoạch điều trị theo patientProfile, dùng để FE biết profile đã có plan ACTIVE chưa
    @GetMapping("/by-profile/{profileId}")
    public ResponseEntity<ApiResponse<List<TreatmentPlanResponse>>> getTreatmentPlansByProfile(
            @PathVariable String profileId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        List<TreatmentPlanResponse> response = treatmentPlanService.getTreatmentPlansByProfile(
                profileId, userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách kế hoạch điều trị theo hồ sơ thành công", response));
    }

    // Lấy chi tiết kế hoạch điều trị kèm sessions/payment schedules
    @GetMapping("/{planId}")
    public ResponseEntity<ApiResponse<TreatmentPlanResponse>> getTreatmentPlanById(
            @PathVariable String planId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        TreatmentPlanResponse response = treatmentPlanService.getTreatmentPlanById(
                planId, userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Lấy chi tiết kế hoạch điều trị thành công", response));
    }

    // Thêm session thủ công vào plan IMPLANT
    @PostMapping("/{planId}/sessions")
    public ResponseEntity<ApiResponse<TreatmentSessionResponse>> addSession(
            @PathVariable String planId,
            @Valid @RequestBody AddTreatmentSessionRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        TreatmentSessionResponse response = treatmentPlanService.addSession(
                planId, request, userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Thêm giai đoạn điều trị thành công", response));
    }

    // Cập nhật trạng thái session (DONE hoặc SKIPPED)
    @PatchMapping("/{planId}/sessions/{sessionId}")
    public ResponseEntity<ApiResponse<TreatmentSessionResponse>> updateSessionStatus(
            @PathVariable String planId,
            @PathVariable String sessionId,
            @Valid @RequestBody UpdateTreatmentSessionRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        TreatmentSessionResponse response = treatmentPlanService.updateSessionStatus(
                planId, sessionId, request, userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Cập nhật trạng thái giai đoạn thành công", response));
    }

    // Huỷ kế hoạch điều trị
    @PatchMapping("/{planId}/cancel")
    public ResponseEntity<ApiResponse<TreatmentPlanResponse>> cancelTreatmentPlan(
            @PathVariable String planId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        TreatmentPlanResponse response = treatmentPlanService.cancelTreatmentPlan(
                planId, userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Huỷ kế hoạch điều trị thành công", response));
    }

    // Bác sĩ hoàn thành buổi khám: cập nhật actual_notes, interval, tăng completedSessions,
    // tự động tạo booking tái khám nếu còn buổi tiếp theo
    @PatchMapping("/{planId}/sessions/{sessionId}/done")
    public ResponseEntity<ApiResponse<TreatmentSessionResponse>> markSessionDone(
            @PathVariable String planId,
            @PathVariable String sessionId,
            @Valid @RequestBody MarkSessionDoneRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        TreatmentSessionResponse response = treatmentPlanService.markSessionDone(
                planId, sessionId, request, userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Hoàn thành buổi khám thành công", response));
    }

    // Bác sĩ hẹn kiểm tra định kỳ sau khi hoàn thành kế hoạch lâm sàng,
    // tạo booking FOLLOW_UP độc lập không thuộc plan cũ
    @PostMapping("/{planId}/schedule-followup")
    public ResponseEntity<ApiResponse<String>> scheduleFollowUp(
            @PathVariable String planId,
            @Valid @RequestBody ScheduleFollowUpRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        String bookingId = treatmentPlanService.scheduleFollowUp(
                planId, request, userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Hẹn kiểm tra định kỳ thành công", bookingId));
    }
}

