package com.andysmiledental.api.controller.receptionist;

import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.admin.StaffResponse;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.interfaces.doctor.IDoctorProfileService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/receptionist/profile")
@RequiredArgsConstructor
public class ReceptionistProfileController {

    // Tái dụng IDoctorProfileService vì lễ tân cũng là Staff — cùng bảng, cùng logic lấy theo accountId
    private final IDoctorProfileService doctorProfileService;

    // Lấy thông tin hồ sơ cá nhân của lễ tân đang đăng nhập (dùng để hiển thị tên trong sidebar)
    @GetMapping
    @PreAuthorize("hasAnyRole('RECEPTIONIST', 'ADMIN')")
    public ResponseEntity<ApiResponse<StaffResponse>> getMyProfile(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        StaffResponse response = doctorProfileService.getMyProfile(userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Lấy hồ sơ thành công", response));
    }
}
