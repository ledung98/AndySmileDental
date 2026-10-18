package com.andysmiledental.api.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "account_unlock_log")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class AccountUnlockLog {

    @Id
    @Column(name = "id", length = 36)
    private String id;

    // Tài khoản bị khóa được mở
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "account_id", nullable = false)
    private Account account;

    // Admin hoặc Lễ tân thực hiện mở khóa
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "unlocked_by_account_id", nullable = false)
    private Account unlockedBy;

    @CreationTimestamp
    @Column(name = "unlocked_at", nullable = false, updatable = false)
    private LocalDateTime unlockedAt;

    // Lý do mở khóa — bắt buộc nhập từ FE
    @Column(name = "reason", length = 500)
    private String reason;
}
