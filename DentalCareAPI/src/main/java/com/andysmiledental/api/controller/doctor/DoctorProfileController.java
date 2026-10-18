package com.andysmiledental.api.controller.doctor;

import com.andysmiledental.api.dto.request.doctor.UpdateDoctorProfileRequest;
import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.admin.StaffResponse;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.interfaces.doctor.IDoctorProfileService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.MediaType;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.bind.annotation.RequestParam;

@RestController
@RequestMapping("/api/doctor/profile")
@RequiredArgsConstructor
@PreAuthorize("hasRole('DOCTOR')")
public class DoctorProfileController {

    private final IDoctorProfileService doctorProfileService;

    // Lấy thông tin hồ sơ cá nhân của bác sĩ đang đăng nhập
    @GetMapping
    public ResponseEntity<ApiResponse<StaffResponse>> getMyProfile(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        StaffResponse response = doctorProfileService.getMyProfile(userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Lấy hồ sơ thành công", response));
    }

    // Cập nhật hồ sơ cá nhân: chỉ cho phép sửa avatar, coverImage, bio, specialization, experienceYears
    @PatchMapping
    public ResponseEntity<ApiResponse<StaffResponse>> updateMyProfile(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @Valid @RequestBody UpdateDoctorProfileRequest request) {
        StaffResponse response = doctorProfileService.updateMyProfile(userDetails.getAccountId(), request);
        return ResponseEntity.ok(ApiResponse.success("Cập nhật hồ sơ thành công", response));
    }

    // Upload avatar từ file ảnh thật (multipart/form-data) — khác với updateMyProfile chỉ nhận URL dạng chuỗi
    @PostMapping(value = "/avatar", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<StaffResponse>> uploadMyAvatar(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestParam("file") MultipartFile file) {
        StaffResponse response = doctorProfileService.uploadMyAvatar(userDetails.getAccountId(), file);
        return ResponseEntity.ok(ApiResponse.success("Cập nhật ảnh đại diện thành công", response));
    }

    // Upload ảnh bìa từ file thật (multipart/form-data) — lưu lên Cloudinary, cập nhật coverImageUrl
    @PostMapping(value = "/cover", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<StaffResponse>> uploadMyCover(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestParam("file") MultipartFile file) {
        StaffResponse response = doctorProfileService.uploadMyCover(userDetails.getAccountId(), file);
        return ResponseEntity.ok(ApiResponse.success("Cập nhật ảnh bìa thành công", response));
    }

    // Upload ảnh bằng cấp mới (multipart/form-data), caption không bắt buộc — thêm vào cuối gallery bằng cấp của bác sĩ
    @PostMapping(value = "/certificate-images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<StaffResponse>> uploadCertificateImage(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "caption", required = false) String caption) {
        StaffResponse response = doctorProfileService.uploadCertificateImage(userDetails.getAccountId(), file, caption);
        return ResponseEntity.ok(ApiResponse.success("Tải ảnh bằng cấp thành công", response));
    }

    // Xoá 1 ảnh bằng cấp thuộc về bác sĩ đang đăng nhập
    @DeleteMapping("/certificate-images/{imageId}")
    public ResponseEntity<ApiResponse<StaffResponse>> deleteCertificateImage(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String imageId) {
        StaffResponse response = doctorProfileService.deleteCertificateImage(userDetails.getAccountId(), imageId);
        return ResponseEntity.ok(ApiResponse.success("Xoá ảnh bằng cấp thành công", response));
    }
}

