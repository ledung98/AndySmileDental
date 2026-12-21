package com.andysmiledental.api.exception;

// OTP bị từ chối sau khi đã ghi nhận lần nhập sai vào temporary_user.
// Các method verify OTP khai báo noRollbackFor lớp này để số lần sai được commit
// cùng transaction hiện tại, không cần mở transaction thứ hai (DEF-01).
// Vẫn là BadRequestException nên GlobalExceptionHandler trả 400 như cũ.
public class OtpRejectedException extends BadRequestException {
    public OtpRejectedException(String message) {
        super(message);
    }
}
