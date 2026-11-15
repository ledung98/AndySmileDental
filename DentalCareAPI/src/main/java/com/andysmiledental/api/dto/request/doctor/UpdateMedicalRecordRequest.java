package com.andysmiledental.api.dto.request.doctor;

import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;

@Getter
@Setter
public class UpdateMedicalRecordRequest {

    private String initialDiagnosis;
    private String finalDiagnosis;
    private String professionalConclusion;
    private String followUpNote;

    // Vị trí răng theo FDI notation
    private String toothPosition;

    // Ngày tái khám dự kiến
    private LocalDate reExaminationDate;
}

