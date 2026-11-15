package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.MedicalRecordAmendment;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MedicalRecordAmendmentRepository
        extends JpaRepository<MedicalRecordAmendment, String> {
}
