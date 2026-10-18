package com.andysmiledental.api.controller.patient;

import com.andysmiledental.api.dto.request.patient.CreatePatientProfileRequest;
import com.andysmiledental.api.dto.request.patient.UpdatePatientProfileRequest;
import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.patient.PatientProfileResponse;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.interfaces.patient.IPatientProfileService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/patient/profiles")
@RequiredArgsConstructor
public class PatientProfileController {

    private final IPatientProfileService patientProfileService;

    // Lấy danh sách profile chưa xoá của account đang đăng nhập
    @GetMapping
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<ApiResponse<List<PatientProfileResponse>>> getMyProfiles(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        List<PatientProfileResponse> data = patientProfileService.getMyProfiles(userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Thành công", data));
    }

    // Lấy chi tiết một profile (kể cả đã xoá — dùng cho khôi phục)
    @GetMapping("/{profileId}")
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<ApiResponse<PatientProfileResponse>> getProfileById(
            @PathVariable String profileId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        PatientProfileResponse data = patientProfileService.getProfileById(profileId, userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Thành công", data));
    }

    // Tạo profile mới
    @PostMapping
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<ApiResponse<PatientProfileResponse>> createProfile(
            @Valid @RequestBody CreatePatientProfileRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        PatientProfileResponse data = patientProfileService.createProfile(request, userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Tạo profile thành công", data));
    }

    // Sửa thông tin profile
    @PutMapping("/{profileId}")
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<ApiResponse<PatientProfileResponse>> updateProfile(
            @PathVariable String profileId,
            @Valid @RequestBody UpdatePatientProfileRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        PatientProfileResponse data = patientProfileService.updateProfile(profileId, request, userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Cập nhật profile thành công", data));
    }

    // Xoá mềm profile
    @DeleteMapping("/{profileId}")
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<ApiResponse<Void>> deleteProfile(
            @PathVariable String profileId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        patientProfileService.deleteProfile(profileId, userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Xoá profile thành công"));
    }

    // Khôi phục profile đã xoá mềm
    @PatchMapping("/{profileId}/restore")
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<ApiResponse<PatientProfileResponse>> restoreProfile(
            @PathVariable String profileId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        PatientProfileResponse data = patientProfileService.restoreProfile(profileId, userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Khôi phục profile thành công", data));
    }
}

