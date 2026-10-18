package com.andysmiledental.api.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "staff")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class Staff {

    @Id
    @Column(name = "staff_id", length = 36)
    private String staffId;

    // 0=ADMIN 1=DOCTOR
    @Column(name = "staff_type", nullable = false)
    private Integer staffType;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "department_id")
    private Department department;

    @Column(name = "full_name", nullable = false, length = 255)
    private String fullName;

    @Column(name = "phone_number", nullable = false, unique = true, length = 15)
    private String phoneNumber;

    @Column(name = "email", unique = true, length = 255)
    private String email;

    @Column(name = "identity_number", unique = true, length = 20)
    private String identityNumber;

    // 0=MALE 1=FEMALE 2=OTHER
    @Column(name = "gender", nullable = false)
    private Integer gender;

    // 0=BS 1=CKI 2=CKII 3=ThS 4=TS 5=GS
    @Column(name = "degree")
    private Integer degree;

    @Column(name = "date_of_birth")
    private LocalDate dateOfBirth;

    @Column(name = "hire_date")
    private LocalDate hireDate;

    @Column(name = "avatar_url", length = 500)
    private String avatarUrl;

    @Column(name = "cover_image_url", length = 500)
    private String coverImageUrl;

    @Column(name = "bio", columnDefinition = "TEXT")
    private String bio;

    @Column(name = "education", columnDefinition = "TEXT")
    private String education;

    @Column(name = "certifications", columnDefinition = "TEXT")
    private String certifications;

    @Column(name = "future_direction", columnDefinition = "TEXT")
    private String futureDirection;

    @Column(name = "profile_slug", length = 300, unique = true)
    private String profileSlug;

    @Column(name = "specialization", length = 255)
    private String specialization;

    @Column(name = "experience_years")
    private Integer experienceYears;

    @Column(name = "is_head_of_department", nullable = false)
    private boolean headOfDepartment;

    @Column(name = "is_active", nullable = false)
    private boolean active;

    @Column(name = "is_deleted", nullable = false)
    private boolean deleted;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}

