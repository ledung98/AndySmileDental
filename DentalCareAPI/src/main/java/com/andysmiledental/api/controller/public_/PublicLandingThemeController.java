package com.andysmiledental.api.controller.public_;

import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.clinic.LandingThemeResponse;
import com.andysmiledental.api.service.interfaces.shared.ILandingThemeService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/*
 * Công khai và chỉ đọc: trang chủ cần biết theme nào đang bật trước khi đăng nhập.
 * Không có endpoint ghi ở đây; chỉ Admin mới đổi được theme (AdminLandingThemeController).
 */
@RestController
@RequestMapping("/api/public/landing-theme")
@RequiredArgsConstructor
public class PublicLandingThemeController {

    private final ILandingThemeService landingThemeService;

    // Lấy theme hiện hành của trang chủ
    @GetMapping
    public ResponseEntity<ApiResponse<LandingThemeResponse>> getTheme() {
        return ResponseEntity.ok(ApiResponse.success("Lấy giao diện trang chủ thành công",
                landingThemeService.getTheme()));
    }
}
