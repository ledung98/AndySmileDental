package com.andysmiledental.api.dto.response.doctor;

import lombok.Builder;
import lombok.Getter;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Getter
@Builder
public class MedicalRecordResponse {

    private String medicalRecordId;

    // Thông tin booking liên kết
    private String bookingId;
    private String bookingCode;

    // Thông tin bệnh nhân
    private String patientId;
    private String patientCode;
    private String patientName;

    // Thông tin bác sĩ
    private String doctorId;
    private String doctorName;

    // Nội dung phiếu khám
    // serviceType: 0=SINGLE 1=BRACES 2=IMPLANT 3=CONSULTATION
    private Integer serviceType;
    private String initialDiagnosis;
    private String finalDiagnosis;
    private String professionalConclusion;
    private String followUpNote;
    private String toothPosition;
    private LocalDate reExaminationDate;

    // Audit trail sửa sau DONE
    private boolean editedAfterDone;
    private LocalDateTime lastEditedAt;

    // Danh sách entry chi tiết
    private List<RecordEntryResponse> entries;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}

