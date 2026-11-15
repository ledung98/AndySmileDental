package com.andysmiledental.api.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "medical_record")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class MedicalRecord {

    @Id
    @Column(name = "medical_record_id", length = 36)
    private String medicalRecordId;

    // booking_id trong DB
    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "booking_id", nullable = false, unique = true)
    private Booking booking;

    // patient_profile_id trong DB
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "patient_profile_id", nullable = false)
    private PatientProfile patientProfile;

    // doctor_staff_id trong DB
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "doctor_staff_id", nullable = false)
    private Staff doctor;

    // treatment_plan_id trong DB
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "treatment_plan_id")
    private TreatmentPlan treatmentPlan;

    // 0=SINGLE 1=BRACES 2=IMPLANT 3=CONSULTATION
    @Column(name = "service_type", nullable = false)
    private Integer serviceType;

    @Column(name = "initial_diagnosis", columnDefinition = "TEXT")
    private String initialDiagnosis;

    @Column(name = "final_diagnosis", columnDefinition = "TEXT")
    private String finalDiagnosis;

    @Column(name = "professional_conclusion", columnDefinition = "TEXT")
    private String professionalConclusion;

    @Column(name = "follow_up_note", columnDefinition = "TEXT")
    private String followUpNote;

    @Column(name = "tooth_position", length = 100)
    private String toothPosition;

    @Column(name = "re_examination_date")
    private LocalDate reExaminationDate;

    // Đánh dấu nếu bác sĩ sửa phiếu khám sau khi booking đã DONE
    @Column(name = "edited_after_done", nullable = false)
    private boolean editedAfterDone;

    // Thời điểm sửa gần nhất sau DONE (null nếu chưa từng sửa sau DONE)
    @Column(name = "last_edited_at")
    private LocalDateTime lastEditedAt;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}
