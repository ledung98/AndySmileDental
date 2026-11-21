package com.andysmiledental.api.entity;

import com.andysmiledental.api.constant.NoChargeReason;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "booking")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class Booking {

    @Id
    @Column(name = "booking_id", length = 36)
    private String bookingId;

    // doctor_schedule_id trong DB
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "doctor_schedule_id")
    private DoctorSchedule doctorSchedule;

    // patient_profile_id trong DB
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "patient_profile_id", nullable = false)
    private PatientProfile patientProfile;

    @Column(name = "booking_code", nullable = false, unique = true, length = 20)
    private String bookingCode;

    // 0=CONSULTATION 1=FIRST_TREATMENT 2=FOLLOW_UP
    @Column(name = "booking_type", nullable = false)
    private Integer bookingType;

    // 0=PENDING 1=CONFIRMED 2=CHECKED_IN 3=IN_PROGRESS 4=DONE 5=CANCELLED 6=NO_SHOW 7=WAITING_PAYMENT
    @Column(name = "booking_status", nullable = false)
    private Integer bookingStatus;

    // 0=UNPAID 1=PAID
    @Column(name = "payment_status", nullable = false)
    private Integer paymentStatus;

    // 0=OFFLINE 1=VNPAY
    @Column(name = "payment_method")
    private Integer paymentMethod;

    // treatment_plan_id trong DB
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "treatment_plan_id")
    private TreatmentPlan treatmentPlan;

    @Column(name = "note", length = 500)
    private String note;

    @Column(name = "cancel_reason", length = 500)
    private String cancelReason;

    @Enumerated(EnumType.ORDINAL)
    @Column(name = "no_charge_reason", columnDefinition = "SMALLINT")
    private NoChargeReason noChargeReason;

    @Column(name = "no_charge_note", columnDefinition = "TEXT")
    private String noChargeNote;

    // cancelled_by account_id trong DB
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cancelled_by")
    private Account cancelledBy;

    @Column(name = "booked_at", nullable = false)
    private LocalDateTime bookedAt;

    @Column(name = "checked_in_at")
    private LocalDateTime checkedInAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "checked_in_by_account_id")
    private Account checkedInBy;

    @Column(name = "in_progress_at")
    private LocalDateTime inProgressAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "accepted_by_staff_id")
    private Staff acceptedBy;

    @Column(name = "completed_at")
    private LocalDateTime completedAt;

    // Mốc bác sĩ xác nhận xong chuyên môn, độc lập với thời điểm thu tiền.
    @Column(name = "clinical_completed_at")
    private LocalDateTime clinicalCompletedAt;

    @Column(name = "cancelled_at")
    private LocalDateTime cancelledAt;

    // Ngày tái khám gợi ý, tính từ ngày hoàn thành + next_session_interval_days
    @Column(name = "suggested_date")
    private LocalDate suggestedDate;

    // FK sang treatment_plan gốc, chỉ có giá trị khi booking_type = FOLLOW_UP
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "source_treatment_plan_id")
    private TreatmentPlan sourceTreatmentPlan;

    @Version
    @Column(name = "version")
    private Long version;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}

