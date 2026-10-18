package com.andysmiledental.api.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import java.time.LocalDateTime;

@Entity
@Table(
    name = "patient_booking_preference",
    uniqueConstraints = @UniqueConstraint(
        name = "uq_patient_preference",
        columnNames = {"patient_profile_id", "preferred_day_of_week", "preferred_hour"}
    )
)
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class PatientBookingPreference {

    @Id
    @Column(name = "id", length = 36)
    private String id;

    // patient_profile_id trong DB
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "patient_profile_id", nullable = false)
    private PatientProfile patientProfile;

    // 0=CN, 1=T2, 2=T3, 3=T4, 4=T5, 5=T6, 6=T7
    @Column(name = "preferred_day_of_week", nullable = false)
    private Integer preferredDayOfWeek;

    // Giờ ưu tiên trong ngày (8-17)
    @Column(name = "preferred_hour", nullable = false)
    private Integer preferredHour;

    // Số lần bệnh nhân đã đặt lịch vào khung giờ này, dùng để xếp hạng ưu tiên
    @Column(name = "booking_count", nullable = false)
    private Integer bookingCount;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}
