package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.repository.AccountRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class LoginAttemptService {

    private final AccountRepository accountRepository;

    // Tăng failed_login_attempts và khoá tài khoản nếu >= 5, commit ngay trong transaction riêng
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordFailedAttempt(String accountId) {
        accountRepository.findById(accountId).ifPresent(acc -> {
            int attempts = acc.getFailedLoginAttempts() + 1;
            acc.setFailedLoginAttempts(attempts);
            if (attempts >= 5) {
                acc.setLocked(true);
            }
            accountRepository.saveAndFlush(acc);
        });
    }
}

