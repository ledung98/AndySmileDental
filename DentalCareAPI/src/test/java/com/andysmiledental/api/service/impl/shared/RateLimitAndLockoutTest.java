// FILE LƯU TẠM (file 22, J5). Đích: DentalCareAPI/src/test/java/com/andysmiledental/api/filter/RateLimitAndLockoutTest.java
// Phạm vi: RateLimitingFilter (nhận request trong giới hạn, bị chặn 429 khi vượt) và LoginAttemptService (chờ tăng dần cho định danh không tồn tại).
// Chưa biên dịch, chưa chạy. Cần kiểm constructor RateLimitingFilter: test dùng @Spy ObjectMapper để ghi body 429.
// Đặt trong package service.impl.shared vì LoginAttemptService có hằng số package-private (THROTTLE_START_ATTEMPTS, THROTTLE_WAIT).
package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.filter.RateLimitingFilter;
import com.andysmiledental.api.repository.AccountRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.io.PrintWriter;
import java.io.StringWriter;
import java.time.Duration;
import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class RateLimitAndLockoutTest {

    // ── RateLimitingFilter ──
    // Constructor nhận (trustedProxies, proxySecret) đều là chuỗi, khởi tạo trực tiếp thay vì @InjectMocks.
    RateLimitingFilter rateLimitingFilter = new RateLimitingFilter("", "");
    @Mock HttpServletRequest request;
    @Mock HttpServletResponse response;
    @Mock FilterChain chain;

    // ── LoginAttemptService ──
    @Mock AccountRepository accountRepository;
    @Mock org.springframework.mail.javamail.JavaMailSender mailSender;

    @InjectMocks
    LoginAttemptService loginAttemptService;

    @Test
    void rateLimit_authPath_eventuallyReturns429() throws Exception {
        when(request.getRequestURI()).thenReturn("/api/auth/login");
        when(request.getContextPath()).thenReturn("");
        when(request.getRemoteAddr()).thenReturn("10.0.0.1");
        StringWriter sw = new StringWriter();
        when(response.getWriter()).thenReturn(new PrintWriter(sw));

        for (int i = 0; i < 100; i++) {
            rateLimitingFilter.doFilter(request, response, chain);
        }

        verify(response, atLeastOnce()).setStatus(429);
    }

    @Test
    void rateLimit_firstRequest_passesThroughChain() throws Exception {
        when(request.getRequestURI()).thenReturn("/api/booking/slots");
        when(request.getContextPath()).thenReturn("");
        when(request.getRemoteAddr()).thenReturn("10.0.0.2");

        rateLimitingFilter.doFilter(request, response, chain);

        verify(chain).doFilter(request, response);
    }

    @Test
    void unknownIdentifier_belowThreshold_noWait() {
        Duration wait = loginAttemptService.unknownIdentifierWait("ghost-1", LocalDateTime.now());

        assertThat(wait).isEqualTo(Duration.ZERO);
    }

    @Test
    void unknownIdentifier_afterThrottleThreshold_waitsThirtySeconds() {
        LocalDateTime now = LocalDateTime.now();
        for (int i = 0; i < LoginAttemptService.THROTTLE_START_ATTEMPTS; i++) {
            loginAttemptService.recordUnknownFailure("ghost-2", now);
        }

        Duration wait = loginAttemptService.unknownIdentifierWait("ghost-2", now);

        assertThat(wait).isNotEqualTo(Duration.ZERO);
        assertThat(wait.getSeconds()).isLessThanOrEqualTo(LoginAttemptService.THROTTLE_WAIT.getSeconds());
    }
}
