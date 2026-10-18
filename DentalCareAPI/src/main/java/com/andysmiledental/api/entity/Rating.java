package com.andysmiledental.api.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import java.time.LocalDateTime;

@Entity
@Table(name = "rating")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class Rating {

    @Id
    @Column(name = "rating_id", length = 36)
    private String ratingId;

    // booking_id trong DB
    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "booking_id", nullable = false, unique = true)
    private Booking booking;

    // doctor_staff_id trong DB
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "doctor_staff_id", nullable = false)
    private Staff doctor;

    // patient_profile_id trong DB
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "patient_profile_id", nullable = false)
    private PatientProfile patientProfile;

    @Column(name = "rating_score", nullable = false)
    private Integer ratingScore;

    @Column(name = "comment", length = 1000)
    private String comment;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
