package com.andysmiledental.api.dto.request.admin;

import jakarta.validation.constraints.*;
import lombok.*;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
public class CreateStaffRequest {

    // 0=ADMIN 1=DOCTOR
    @NotNull(message = "staffType không được để trống")
    private Integer staffType;

    private Integer departmentId;

    @NotBlank(message = "Họ tên không được để trống")
    @Size(max = 255)
    private String fullName;

    @NotBlank(message = "Số điện thoại không được để trống")
    @Pattern(regexp = "^0\\d{9}$", message = "Số điện thoại không hợp lệ")
    private String phoneNumber;

    @Email(message = "Email không hợp lệ")
    @Size(max = 255)
    private String email;

    @Size(max = 20)
    private String identityNumber;

    // 0=MALE 1=FEMALE 2=OTHER, mặc định 2
    private Integer gender = 2;

    // 0=BS 1=CKI 2=CKII 3=ThS 4=TS 5=GS
    private Integer degree;

    private String dateOfBirth;  // yyyy-MM-dd

    private String hireDate;     // yyyy-MM-dd

    @Size(max = 255)
    private String specialization;

    private Integer experienceYears;
}

