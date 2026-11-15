package com.andysmiledental.api.dto.request.doctor;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;

@Getter
@Setter
public class AmendMedicalRecordRequest {

    private String initialDiagnosis;
    private String finalDiagnosis;
    private String professionalConclusion;
    private String followUpNote;
    private String toothPosition;
    private LocalDate reExaminationDate;

    @NotBlank(message = "Lý do bổ sung hồ sơ là bắt buộc")
    private String reason;
}
