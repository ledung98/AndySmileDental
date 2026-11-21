package com.andysmiledental.api.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "record_entry", uniqueConstraints = @UniqueConstraint(
        name = "uk_record_entry_medical_record_order",
        columnNames = {"medical_record_id", "entry_order"}))
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class RecordEntry {

    @Id
    @Column(name = "record_entry_id", length = 36)
    private String recordEntryId;

    // medical_record_id trong DB
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "medical_record_id", nullable = false)
    private MedicalRecord medicalRecord;

    // treatment_session_id trong DB
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "treatment_session_id")
    private TreatmentSession treatmentSession;

    @Column(name = "entry_order", nullable = false)
    private Integer entryOrder;

    @Column(name = "visit_date", nullable = false)
    private LocalDate visitDate;

    @Column(name = "chief_complaint", columnDefinition = "TEXT")
    private String chiefComplaint;

    @Column(name = "examination_note", columnDefinition = "TEXT")
    private String examinationNote;

    @Column(name = "treatment_note", columnDefinition = "TEXT")
    private String treatmentNote;

    @Column(name = "used_materials", columnDefinition = "TEXT")
    private String usedMaterials;

    @Column(name = "re_examination_date")
    private LocalDate reExaminationDate;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}

