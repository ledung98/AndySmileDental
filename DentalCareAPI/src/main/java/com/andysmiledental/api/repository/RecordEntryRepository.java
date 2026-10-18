package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.RecordEntry;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface RecordEntryRepository extends JpaRepository<RecordEntry, String> {

    // Lấy toàn bộ entry của một MedicalRecord, sắp xếp theo thứ tự
    @Query("SELECT e FROM RecordEntry e WHERE e.medicalRecord.medicalRecordId = :medicalRecordId ORDER BY e.entryOrder ASC")
    List<RecordEntry> findByMedicalRecordId(@Param("medicalRecordId") String medicalRecordId);

    // Đếm số entry hiện có để tính entryOrder tiếp theo
    @Query("SELECT COUNT(e) FROM RecordEntry e WHERE e.medicalRecord.medicalRecordId = :medicalRecordId")
    int countByMedicalRecordId(@Param("medicalRecordId") String medicalRecordId);
}

