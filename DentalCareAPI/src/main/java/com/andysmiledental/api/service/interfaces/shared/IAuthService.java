package com.andysmiledental.api.service.interfaces.shared;

import com.andysmiledental.api.dto.request.auth.*;
import com.andysmiledental.api.dto.request.auth.GoogleLoginRequest;
import com.andysmiledental.api.dto.request.auth.CompleteProfileRequest;
import com.andysmiledental.api.dto.response.auth.LoginResponse;

public interface IAuthService {

    // Bước 1 đăng ký: kiểm tra trùng phone/email, gửi OTP
    void register(RegisterRequest request);

    // Bước 2 đăng ký: xác thực OTP, tạo account
    void verifyOtp(VerifyOtpRequest request);

    // Đăng nhập: trả về LoginResponse và set cookie JWT
    LoginResponse login(LoginRequest request, jakarta.servlet.http.HttpServletResponse response);

    // Đổi mật khẩu
    void changePassword(ChangePasswordRequest request, String accountId);

    // Logout: xoá cookie
    void logout(jakarta.servlet.http.HttpServletResponse response);

    // Đăng nhập bằng Google: verify id_token, tìm hoặc tạo account Patient, phát JWT
    LoginResponse googleLogin(GoogleLoginRequest request, jakarta.servlet.http.HttpServletResponse response);

    // Bổ sung thông tin còn thiếu (phone, ngày sinh, giới tính) sau khi đăng nhập Google lần đầu
    void completeProfile(CompleteProfileRequest request, String accountId);
}
