package com.andysmiledental.api.dto.request.patient;

import jakarta.validation.constraints.*;
import lombok.*;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class CreatePatientProfileRequest {

    @NotBlank(message = "Họ tên không được để trống")
    @Size(max = 255, message = "Họ tên tối đa 255 ký tự")
    private String fullName;

    @NotNull(message = "Ngày sinh không được để trống")
    private String dateOfBirth; // yyyy-MM-dd

    @NotNull(message = "Giới tính không được để trống")
    private Integer gender; // 0=MALE 1=FEMALE 2=OTHER

    @Size(max = 15, message = "Số điện thoại tối đa 15 ký tự")
    private String phoneNumber;

    @Size(max = 255, message = "Email tối đa 255 ký tự")
    @Email(message = "Email không hợp lệ")
    private String email;

    @Size(max = 20, message = "CCCD tối đa 20 ký tự")
    private String identityNumber;

    @Size(max = 5, message = "Nhóm máu tối đa 5 ký tự")
    private String bloodType;

    @Size(max = 1000, message = "Ghi chú dị ứng tối đa 1000 ký tự")
    private String allergyNote;

    private String medicalHistory;

    // 0=SELF 1=CHILD 2=PARENT 3=SPOUSE 4=OTHER
    // Nếu null và là profile đầu tiên thì backend tự set SELF
    private Integer relationshipType;

    @Size(max = 255, message = "Địa chỉ tối đa 255 ký tự")
    private String streetAddress;

    private Integer wardId;
    private Integer nationId;
}

