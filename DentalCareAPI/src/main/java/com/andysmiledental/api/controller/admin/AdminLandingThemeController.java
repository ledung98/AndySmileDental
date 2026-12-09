package com.andysmiledental.api.controller.admin;

import com.andysmiledental.api.dto.request.admin.UpdateLandingThemeRequest;
import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.clinic.LandingThemeResponse;
import com.andysmiledental.api.service.interfaces.shared.ILandingThemeService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/landing-theme")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminLandingThemeController {

    private final ILandingThemeService landingThemeService;

    // Admin xem theme đang bật để điền sẵn vào form
    @GetMapping
    public ResponseEntity<ApiResponse<LandingThemeResponse>> getTheme() {
        return ResponseEntity.ok(ApiResponse.success("Lấy giao diện trang chủ thành công",
                landingThemeService.getTheme()));
    }

    // Admin chọn theme mới cho trang chủ, khách truy cập thấy ngay ở lần tải trang kế tiếp
    @PutMapping
    public ResponseEntity<ApiResponse<LandingThemeResponse>> updateTheme(
            @Valid @RequestBody UpdateLandingThemeRequest request) {
        return ResponseEntity.ok(ApiResponse.success("Đã lưu giao diện trang chủ",
                landingThemeService.updateTheme(request)));
    }
}
