package com.andysmiledental.api.dto.request.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

@Data
public class CompleteProfileRequest {

    // Số điện thoại bắt buộc sau khi đăng nhập Google lần đầu
    @NotBlank(message = "Số điện thoại không được để trống")
    @Pattern(regexp = "^(0[3-9]\\d{8})$", message = "Số điện thoại không đúng định dạng")
    private String phoneNumber;

    // Ngày sinh dạng yyyy-MM-dd
    @NotBlank(message = "Ngày sinh không được để trống")
    private String dateOfBirth;

    // Giới tính: 0 = Nữ, 1 = Nam
    @NotNull(message = "Giới tính không được để trống")
    private Integer gender;
}
