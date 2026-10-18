package com.andysmiledental.api.dto.request.receptionist;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class UnlockAccountRequest {

    // Lý do mở khóa — bắt buộc nhập để ghi vào account_unlock_log
    @NotBlank(message = "Vui lòng nhập lý do mở khóa tài khoản")
    @Size(max = 500, message = "Lý do không được vượt quá 500 ký tự")
    private String reason;
}
