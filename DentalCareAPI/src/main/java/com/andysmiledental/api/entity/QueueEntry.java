package com.andysmiledental.api.entity;

import com.andysmiledental.api.constant.QueueEntryStatus;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "queue_entry", uniqueConstraints = @UniqueConstraint(
        name = "uk_queue_entry_doctor_date_number",
        columnNames = {"doctor_staff_id", "queue_date", "queue_number"}))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class QueueEntry {

    @Id
    @Column(name = "queue_entry_id", length = 36)
    private String queueEntryId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "booking_id", nullable = false)
    private Booking booking;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "doctor_staff_id", nullable = false)
    private Staff doctor;

    @Column(name = "queue_date", nullable = false)
    private LocalDate queueDate;

    @Column(name = "queue_number", nullable = false)
    private Integer queueNumber;

    @Enumerated(EnumType.ORDINAL)
    @Column(name = "status", nullable = false, columnDefinition = "SMALLINT")
    private QueueEntryStatus status;

    @Column(name = "is_priority", nullable = false)
    private boolean priority;

    @Column(name = "priority_reason", length = 500)
    private String priorityReason;

    @Column(name = "is_late", nullable = false)
    private boolean late;

    @Column(name = "late_minutes")
    private Integer lateMinutes;

    @Column(name = "is_walk_in", nullable = false)
    private boolean walkIn;

    @Column(name = "early_check_in_override", nullable = false)
    private boolean earlyCheckInOverride;

    @Column(name = "early_check_in_reason", length = 500)
    private String earlyCheckInReason;

    @Column(name = "accepted_out_of_order", nullable = false)
    private boolean acceptedOutOfOrder;

    @Column(name = "coordination_reason", length = 500)
    private String coordinationReason;

    @Column(name = "entered_at", nullable = false)
    private LocalDateTime enteredAt;

    @Column(name = "left_at")
    private LocalDateTime leftAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}
