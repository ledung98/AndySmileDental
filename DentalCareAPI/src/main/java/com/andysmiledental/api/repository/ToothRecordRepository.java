package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.ToothRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ToothRecordRepository extends JpaRepository<ToothRecord, Long> {

    /* Lấy sơ đồ răng của 1 buổi khám */
    List<ToothRecord> findByMedicalRecord_MedicalRecordId(String medicalRecordId);

    /* Lấy lịch sử tất cả buổi khám của 1 bệnh nhân (qua patient_profile) */
    List<ToothRecord> findByMedicalRecord_PatientProfile_PatientProfileId(String patientProfileId);

    /* Xóa toàn bộ record cũ của 1 buổi khám trước khi lưu sơ đồ mới */
    void deleteByMedicalRecord_MedicalRecordId(String medicalRecordId);
}
