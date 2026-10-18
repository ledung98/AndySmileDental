package com.andysmiledental.api.service.interfaces.shared;

public interface IOtpService {

    // Gửi OTP về email, lưu hash vào temporary_user
    void sendOtp(String phoneNumber, String email, String passwordHash);

    // Xác thực OTP, trả về true nếu hợp lệ
    boolean verifyOtp(String phoneNumber, String otp);
}
