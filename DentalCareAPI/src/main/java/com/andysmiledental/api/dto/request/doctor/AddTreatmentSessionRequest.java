package com.andysmiledental.api.dto.request.doctor;

import jakarta.validation.constraints.*;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

@Data
public class AddTreatmentSessionRequest {

    @NotBlank(message = "sessionLabel không được để trống")
    @Size(max = 255, message = "sessionLabel tối đa 255 ký tự")
    private String sessionLabel;

    @NotNull(message = "sessionFee không được để trống")
    @DecimalMin(value = "0.0", message = "sessionFee không được âm")
    private BigDecimal sessionFee;

    // Ngày dự kiến thực hiện session (không bắt buộc)
    private LocalDate plannedDate;

    @Size(max = 2000, message = "notes tối đa 2000 ký tự")
    private String notes;
}

