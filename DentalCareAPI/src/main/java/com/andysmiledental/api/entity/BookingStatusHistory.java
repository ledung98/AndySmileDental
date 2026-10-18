package com.andysmiledental.api.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import java.time.LocalDateTime;

@Entity
@Table(name = "booking_status_history")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class BookingStatusHistory {

    @Id
    @Column(name = "id", length = 36)
    private String id;

    // booking_id trong DB
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "booking_id", nullable = false)
    private Booking booking;

    @Column(name = "old_status")
    private Integer oldStatus;

    @Column(name = "new_status", nullable = false)
    private Integer newStatus;

    // changed_by_account_id trong DB
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "changed_by_account_id")
    private Account changedBy;

    @Column(name = "note", length = 500)
    private String note;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
