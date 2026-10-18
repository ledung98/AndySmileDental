package com.andysmiledental.api.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "treatment_session")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class TreatmentSession {

    @Id
    @Column(name = "treatment_session_id", length = 36)
    private String treatmentSessionId;

    // treatment_plan_id trong DB
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "treatment_plan_id", nullable = false)
    private TreatmentPlan treatmentPlan;

    // booking_id trong DB
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "booking_id")
    private Booking booking;

    @Column(name = "session_label", nullable = false, length = 255)
    private String sessionLabel;

    @Column(name = "session_fee", nullable = false, precision = 15, scale = 2)
    private BigDecimal sessionFee;

    @Column(name = "session_order", nullable = false)
    private Integer sessionOrder;

    @Column(name = "planned_date")
    private LocalDate plannedDate;

    // 0=PENDING 1=DONE 2=SKIPPED
    @Column(name = "status", nullable = false)
    private Integer status;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

    // Kế hoạch dự kiến do bác sĩ ghi trước buổi khám
    @Column(name = "planned_description", columnDefinition = "TEXT")
    private String plannedDescription;

    // Ghi chú thực tế sau khi bác sĩ hoàn thành buổi khám
    @Column(name = "actual_notes", columnDefinition = "TEXT")
    private String actualNotes;

    // Khoảng cách ngày đến buổi tái khám tiếp theo, do bác sĩ chủ động chọn
    @Column(name = "next_session_interval_days")
    private Integer nextSessionIntervalDays;

    // booking được tạo tự động cho lần tái khám tiếp theo
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "scheduled_booking_id")
    private Booking scheduledBooking;

    // Lý do bác sĩ ghi khi hẹn kiểm tra định kỳ sau buổi cuối
    @Column(name = "follow_up_notes", columnDefinition = "TEXT")
    private String followUpNotes;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}

