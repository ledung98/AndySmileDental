package com.andysmiledental.api.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

@Entity
@Table(name = "doctor_schedule")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class DoctorSchedule {

    @Id
    @Column(name = "doctor_schedule_id", length = 36)
    private String doctorScheduleId;

    // doctor_staff_id trong DB
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "doctor_staff_id", nullable = false)
    private Staff doctor;

    // service_id trong DB
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "service_id", nullable = false)
    private DentalService service;

    // room_id trong DB
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "room_id")
    private Room room;

    @Column(name = "work_date", nullable = false)
    private LocalDate workDate;

    @Column(name = "start_time", nullable = false)
    private LocalTime startTime;

    @Column(name = "end_time", nullable = false)
    private LocalTime endTime;

    @Column(name = "max_slots", nullable = false)
    private Integer maxSlots;

    @Column(name = "current_slots", nullable = false)
    private Integer currentSlots;

    // 0=AVAILABLE 1=FULL 2=LOCKED 3=CANCELLED
    @Column(name = "status", nullable = false)
    private Integer status;

    // 0=SELF 1=PENDING_CONFIRM 2=CONFIRMED 3=REJECTED
    @Column(name = "confirm_status", nullable = false)
    private Integer confirmStatus;

    // created_by_account_id trong DB
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private Account createdBy;

    @Column(name = "locked_until")
    private LocalDateTime lockedUntil;

    @Column(name = "reject_reason", length = 500)
    private String rejectReason;

    @Column(name = "is_active", nullable = false)
    private boolean active;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}
