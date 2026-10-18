package com.andysmiledental.api.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "treatment_plan")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class TreatmentPlan {

    @Id
    @Column(name = "treatment_plan_id", length = 36)
    private String treatmentPlanId;

    // patient_profile_id trong DB
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "patient_profile_id", nullable = false)
    private PatientProfile patientProfile;

    // doctor_staff_id trong DB
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "doctor_staff_id", nullable = false)
    private Staff doctor;

    // 0=BRACES 1=IMPLANT 2=OTHER
    @Column(name = "plan_type", nullable = false)
    private Integer planType;

    @Column(name = "plan_title", nullable = false, length = 255)
    private String planTitle;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "end_date")
    private LocalDate endDate;

    // 0=ACTIVE 1=COMPLETED 2=CANCELLED 3=PAUSED
    @Column(name = "status", nullable = false)
    private Integer status;

    @Column(name = "total_amount", nullable = false, precision = 15, scale = 2)
    private BigDecimal totalAmount;

    @Column(name = "initial_deposit", nullable = false, precision = 15, scale = 2)
    private BigDecimal initialDeposit;

    // BRACES only
    @Column(name = "monthly_payment", precision = 15, scale = 2)
    private BigDecimal monthlyPayment;

    @Column(name = "amount_paid", nullable = false, precision = 15, scale = 2)
    private BigDecimal amountPaid;

    // BRACES only
    @Column(name = "duration_months")
    private Integer durationMonths;

    @Column(name = "next_booking_date")
    private LocalDate nextBookingDate;

    // Tổng số buổi điều trị trong kế hoạch
    @Column(name = "total_sessions", nullable = false)
    private Integer totalSessions;

    // Số buổi đã hoàn thành, tăng dần mỗi khi markSessionDone
    @Column(name = "completed_sessions", nullable = false)
    private Integer completedSessions;

    // Ghi chú tổng quan kế hoạch (khác với description mô tả chi tiết)
    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}

