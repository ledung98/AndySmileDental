package com.andysmiledental.api.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "payment_schedule")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class PaymentSchedule {

    @Id
    @Column(name = "payment_schedule_id", length = 36)
    private String paymentScheduleId;

    // treatment_plan_id trong DB
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "treatment_plan_id", nullable = false)
    private TreatmentPlan treatmentPlan;

    @Column(name = "due_date", nullable = false)
    private LocalDate dueDate;

    @Column(name = "amount", nullable = false, precision = 15, scale = 2)
    private BigDecimal amount;

    @Column(name = "session_label", nullable = false, length = 100)
    private String sessionLabel;

    // 0=PENDING 1=PAID 2=OVERDUE
    @Column(name = "status", nullable = false)
    private Integer status;

    @Column(name = "paid_at")
    private LocalDateTime paidAt;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}

