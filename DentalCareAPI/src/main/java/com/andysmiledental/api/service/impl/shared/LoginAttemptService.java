package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Role;
import com.andysmiledental.api.repository.AccountRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class LoginAttemptService {

    private final AccountRepository accountRepository;

    @Value("${security.max-failed-attempts:5}")
    private int maxFailedAttempts;

    @Value("${security.lockout-duration-minutes:30}")
    private int lockoutDurationMinutes;

    // Tăng số lần đăng nhập sai, cập nhật lastFailedLoginAt, khóa tài khoản nếu đạt ngưỡng.
    // Không khóa nếu là Admin duy nhất còn lại trong hệ thống.
    // Chạy trong transaction riêng để commit ngay, tránh bị rollback theo transaction cha.
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordFailedAttempt(String accountId) {
        accountRepository.findById(accountId).ifPresent(acc -> {
            int attempts = acc.getFailedLoginAttempts() + 1;
            acc.setFailedLoginAttempts(attempts);

            if (attempts >= maxFailedAttempts) {
                // Bảo vệ Admin duy nhất: không khóa nếu đây là Admin cuối cùng còn active
                boolean isAdmin = acc.getRoles().stream()
                        .map(Role::getRoleName)
                        .anyMatch(r -> r.equals("ADMIN"));
                if (isAdmin) {
                    long activeAdminCount = accountRepository.countActiveAdminAccounts();
                    if (activeAdminCount <= 1) {
                        // Chỉ ghi nhận counter, không khóa
                        accountRepository.saveAndFlush(acc);
                        return;
                    }
                }
                acc.setLocked(true);
                acc.setLockedUntil(LocalDateTime.now().plusMinutes(lockoutDurationMinutes));
            }

            accountRepository.saveAndFlush(acc);
        });
    }

    // Reset trạng thái sau khi đăng nhập thành công
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void resetAttempts(String accountId) {
        accountRepository.findById(accountId).ifPresent(acc -> {
            acc.setFailedLoginAttempts(0);
            acc.setLocked(false);
            acc.setLockedUntil(null);
            accountRepository.saveAndFlush(acc);
        });
    }
}
