package com.andysmiledental.api.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "queue_counter", uniqueConstraints = @UniqueConstraint(
        name = "uk_queue_counter_doctor_date", columnNames = {"doctor_staff_id", "queue_date"}))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class QueueCounter {

    @Id
    @Column(name = "queue_counter_id", length = 36)
    private String queueCounterId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "doctor_staff_id", nullable = false)
    private Staff doctor;

    @Column(name = "queue_date", nullable = false)
    private LocalDate queueDate;

    @Column(name = "last_number", nullable = false)
    private Integer lastNumber;

    @Version
    @Column(name = "version", nullable = false)
    private Long version;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}
