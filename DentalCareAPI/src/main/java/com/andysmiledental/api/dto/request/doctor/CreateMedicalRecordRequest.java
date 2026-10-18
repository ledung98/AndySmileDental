package com.andysmiledental.api.dto.request.doctor;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;

@Getter
@Setter
public class CreateMedicalRecordRequest {

    // serviceType: 0=SINGLE 1=BRACES 2=IMPLANT 3=CONSULTATION
    @NotNull(message = "serviceType không được để trống")
    @Min(value = 0, message = "serviceType không hợp lệ")
    @Max(value = 3, message = "serviceType không hợp lệ")
    private Integer serviceType;

    private String initialDiagnosis;

    // Vị trí răng theo FDI notation, ví dụ: "16,17,26"
    private String toothPosition;

    // Ngày tái khám dự kiến
    private LocalDate reExaminationDate;
}

