package com.andysmiledental.api.dto.request.admin;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;

@Getter
public class MergePatientRequest {

    @NotBlank(message = "Patient chính không được để trống")
    private String primaryPatientId;

    @NotBlank(message = "Patient phụ không được để trống")
    private String secondaryPatientId;
}

