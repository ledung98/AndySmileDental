package com.andysmiledental.api.dto.request.admin;

import jakarta.validation.constraints.*;
import lombok.*;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
public class UpdateStaffRequest {

    @NotBlank(message = "Họ tên không được để trống")
    @Size(max = 255)
    private String fullName;

    @Pattern(regexp = "^0\\d{9}$", message = "Số điện thoại không hợp lệ")
    private String phoneNumber;

    @Email(message = "Email không hợp lệ")
    @Size(max = 255)
    private String email;

    @Size(max = 20)
    private String identityNumber;

    private Integer gender;

    private Integer degree;

    private String dateOfBirth;  // yyyy-MM-dd

    private String hireDate;     // yyyy-MM-dd

    private String avatarUrl;

    private String coverImageUrl;

    private String bio;

    @Size(max = 255)
    private String specialization;

    private Integer experienceYears;

    private Integer departmentId;
}

