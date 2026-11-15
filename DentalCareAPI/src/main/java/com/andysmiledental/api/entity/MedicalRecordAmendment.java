package com.andysmiledental.api.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "medical_record_amendment")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MedicalRecordAmendment {

    @Id
    @Column(name = "medical_record_amendment_id", length = 36)
    private String medicalRecordAmendmentId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "medical_record_id", nullable = false)
    private MedicalRecord medicalRecord;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "doctor_staff_id", nullable = false)
    private Staff doctor;

    @Column(name = "reason", nullable = false, length = 1000)
    private String reason;

    @Column(name = "edited_at", nullable = false)
    private LocalDateTime editedAt;
}
