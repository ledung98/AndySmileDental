package com.andysmiledental.api.dto.request.doctor;

import jakarta.validation.constraints.*;
import lombok.Data;

@Data
public class UpdateTreatmentSessionRequest {

    // status: 1=DONE, 2=SKIPPED (không cho phép set về PENDING)
    @NotNull(message = "status không được để trống")
    @Min(value = 1, message = "status không hợp lệ (1=DONE, 2=SKIPPED)")
    @Max(value = 2, message = "status không hợp lệ (1=DONE, 2=SKIPPED)")
    private Integer status;

    @Size(max = 2000, message = "notes tối đa 2000 ký tự")
    private String notes;
}

