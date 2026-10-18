package com.andysmiledental.api.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import java.time.LocalDateTime;

@Entity
@Table(name = "patient_profile")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class PatientProfile {

    @Id
    @Column(name = "patient_profile_id", length = 36)
    private String patientProfileId;

    // account_id trong DB
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "account_id")
    private Account account;

    // patient_id trong DB
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "patient_id", nullable = false)
    private Patient patient;

    // nation_id trong DB
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "nation_id")
    private Nation nation;

    // ward_id trong DB
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "ward_id")
    private Ward ward;

    // 0=SELF 1=CHILD 2=PARENT 3=SPOUSE 4=OTHER
    @Column(name = "relationship_type", nullable = false)
    private Integer relationshipType;

    @Column(name = "is_self", nullable = false)
    private boolean self;

    @Column(name = "street_address", length = 255)
    private String streetAddress;

    @Column(name = "is_default_profile", nullable = false)
    private boolean defaultProfile;

    @Column(name = "is_deleted", nullable = false)
    private boolean deleted;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}

