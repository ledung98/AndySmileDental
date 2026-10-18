package com.andysmiledental.api.dto.request.receptionist;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;

/**
 * Dữ liệu để lễ tân tạo mới bệnh nhân walk-in chưa có trong hệ thống.
 * Dùng khi lễ tân không tìm thấy bệnh nhân nào khớp sau bước tìm kiếm.
 */
@Getter
@Setter
public class WalkInPatientRequest {

    @NotBlank(message = "Họ tên bệnh nhân không được để trống")
    @Size(max = 255, message = "Họ tên không quá 255 ký tự")
    private String fullName;

    @Size(max = 15, message = "Số điện thoại không quá 15 ký tự")
    private String phoneNumber;

    // 0=NAM 1=NỮ 2=KHÁC
    @NotNull(message = "Giới tính không được để trống")
    private Integer gender;

    @NotNull(message = "Ngày sinh không được để trống")
    private LocalDate dateOfBirth;

    private String allergyNote;

    private String medicalHistory;
}
