package com.andysmiledental.api.controller;

import com.andysmiledental.api.dto.request.auth.*;
import com.andysmiledental.api.dto.request.auth.CompleteProfileRequest;
import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.auth.LoginResponse;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.interfaces.shared.IAuthService;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final IAuthService authService;

    // Bước 1 đăng ký: gửi OTP về email
    @PostMapping("/register")
    public ResponseEntity<ApiResponse<Void>> register(@Valid @RequestBody RegisterRequest request) {
        authService.register(request);
        return ResponseEntity.ok(ApiResponse.success("Mã OTP đã được gửi về email của bạn."));
    }

    // Bước 2 đăng ký: xác thực OTP và tạo tài khoản
    @PostMapping("/verify-otp")
    public ResponseEntity<ApiResponse<Void>> verifyOtp(@Valid @RequestBody VerifyOtpRequest request) {
        authService.verifyOtp(request);
        return ResponseEntity.ok(ApiResponse.success("Đăng ký thành công. Vui lòng đăng nhập."));
    }

    // Đăng nhập: trả về thông tin user, JWT set vào httpOnly cookie
    @PostMapping("/login")
    public ResponseEntity<ApiResponse<LoginResponse>> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletResponse response) {
        LoginResponse loginResponse = authService.login(request, response);
        return ResponseEntity.ok(ApiResponse.success("Đăng nhập thành công.", loginResponse));
    }

    // Đổi mật khẩu — yêu cầu đã đăng nhập
    @PostMapping("/change-password")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Void>> changePassword(
            @Valid @RequestBody ChangePasswordRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        authService.changePassword(request, userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Đổi mật khẩu thành công."));
    }

    // Đăng nhập bằng Google: nhận id_token từ FE, verify với Google, phát JWT như login thường
    @PostMapping("/google-login")
    public ResponseEntity<ApiResponse<LoginResponse>> googleLogin(
            @RequestBody GoogleLoginRequest request,
            HttpServletResponse response) {
        LoginResponse loginResponse = authService.googleLogin(request, response);
        return ResponseEntity.ok(ApiResponse.success("Đăng nhập Google thành công.", loginResponse));
    }

    // Bổ sung thông tin còn thiếu sau khi đăng nhập Google lần đầu (phone, ngày sinh, giới tính)
    @PatchMapping("/complete-profile")
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<ApiResponse<Void>> completeProfile(
            @Valid @RequestBody CompleteProfileRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        authService.completeProfile(request, userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Đã cập nhật thông tin thành công."));
    }

    // Logout: xoá JWT cookie
    @PostMapping("/logout")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Void>> logout(HttpServletResponse response) {
        authService.logout(response);
        return ResponseEntity.ok(ApiResponse.success("Đăng xuất thành công."));
    }
}

