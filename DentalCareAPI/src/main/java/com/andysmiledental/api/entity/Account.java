package com.andysmiledental.api.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.Set;

@Entity
@Table(name = "account")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class Account {

    @Id
    @Column(name = "account_id", length = 36)
    private String accountId;

    // staff_id trong DB — dùng tên field Java là staff
    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "staff_id", unique = true)
    private Staff staff;

    @Column(name = "phone_number", unique = true, length = 15)
    private String phoneNumber;

    @Column(name = "email", unique = true, length = 255)
    private String email;

    @Column(name = "password_hash", nullable = false, length = 255)
    private String passwordHash;

    @Column(name = "password_changed_at")
    private LocalDateTime passwordChangedAt;

    @Column(name = "last_login_at")
    private LocalDateTime lastLoginAt;

    @Column(name = "last_login_ip", length = 45)
    private String lastLoginIp;

    @Column(name = "failed_login_attempts", nullable = false)
    private Integer failedLoginAttempts;

    @Column(name = "locked_until")
    private LocalDateTime lockedUntil;

    @Column(name = "noshow_count", nullable = false)
    private Integer noshowCount;

    // Số lần bỏ lịch liên tiếp — reset về 0 khi Admin/Lễ tân mở khóa, đủ 3 thì tự khóa tài khoản
    @Column(name = "consecutive_noshow_count", nullable = false)
    private Integer consecutiveNoshowCount;

    // Số lần admin đã mở khoá tài khoản do no-show — dùng để theo dõi lịch sử, không reset khi mở khoá
    @Column(name = "noshow_unlock_count", nullable = false)
    private Integer noshowUnlockCount;

    @Column(name = "cancel_count", nullable = false)
    private Integer cancelCount;

    @Column(name = "is_locked", nullable = false)
    private boolean locked;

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

    // Join qua account_role để lấy danh sách Role — dùng trong CustomUserDetails
    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(
            name = "account_role",
            joinColumns = @JoinColumn(name = "account_id"),
            inverseJoinColumns = @JoinColumn(name = "role_id")
    )
    @Builder.Default
    private Set<Role> roles = new HashSet<>();
}

