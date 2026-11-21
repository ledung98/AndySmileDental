package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.entity.MedicalRecord;
import com.andysmiledental.api.entity.RecordEntry;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.exception.BadRequestException;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class ClinicalCompletionValidatorTest {

    private final ClinicalCompletionValidator validator = new ClinicalCompletionValidator();

    /** Hồ sơ đủ chief complaint, diagnosis và hướng xử lý phải hợp lệ. */
    @Test
    void validClinicalRecordPasses() {
        MedicalRecord record = MedicalRecord.builder()
                .doctor(Staff.builder().staffId("doctor-1").build())
                .finalDiagnosis("Viêm tủy")
                .build();
        RecordEntry entry = RecordEntry.builder()
                .chiefComplaint("Đau răng")
                .treatmentNote("Điều trị nội nha")
                .build();

        assertDoesNotThrow(() -> validator.validate(record, List.of(entry)));
    }

    /** Thiếu chief complaint phải bị từ chối. */
    @Test
    void missingChiefComplaintIsRejected() {
        MedicalRecord record = MedicalRecord.builder()
                .doctor(Staff.builder().staffId("doctor-1").build())
                .initialDiagnosis("Sâu răng")
                .followUpNote("Theo dõi")
                .build();

        assertThrows(BadRequestException.class, () -> validator.validate(record, List.of()));
    }

    /** Thiếu toàn bộ diagnosis và conclusion phải bị từ chối. */
    @Test
    void missingDiagnosisIsRejected() {
        MedicalRecord record = MedicalRecord.builder()
                .doctor(Staff.builder().staffId("doctor-1").build())
                .followUpNote("Theo dõi")
                .build();
        RecordEntry entry = RecordEntry.builder().chiefComplaint("Đau răng").build();

        assertThrows(BadRequestException.class, () -> validator.validate(record, List.of(entry)));
    }

    /** Thiếu treatment note và follow-up note phải bị từ chối. */
    @Test
    void missingTreatmentAndFollowUpIsRejected() {
        MedicalRecord record = MedicalRecord.builder()
                .doctor(Staff.builder().staffId("doctor-1").build())
                .professionalConclusion("Cần điều trị")
                .build();
        RecordEntry entry = RecordEntry.builder().chiefComplaint("Đau răng").build();

        assertThrows(BadRequestException.class, () -> validator.validate(record, List.of(entry)));
    }

    /** Hồ sơ thiếu bác sĩ chịu trách nhiệm phải bị từ chối. */
    @Test
    void missingDoctorIsRejected() {
        MedicalRecord record = MedicalRecord.builder()
                .finalDiagnosis("Viêm lợi")
                .followUpNote("Theo dõi")
                .build();
        RecordEntry entry = RecordEntry.builder().chiefComplaint("Chảy máu lợi").build();

        assertThrows(BadRequestException.class, () -> validator.validate(record, List.of(entry)));
    }
}
