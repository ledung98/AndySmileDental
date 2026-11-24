package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.repository.AccountRepository;
import org.junit.jupiter.api.Test;
import org.springframework.mail.javamail.JavaMailSender;

import java.time.Duration;
import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

/** TASK-S5: quy tắc tính thời gian chờ khi đăng nhập sai. */
class LoginAttemptServiceTest {

    private static final LocalDateTime NOW = LocalDateTime.of(2026, 11, 29, 9, 0);

    /** Sai 1, 2 lần chưa phải chờ. */
    @Test
    void firstTwoFailuresNoWait() {
        assertThat(LoginAttemptService.computeWait(1, false)).isZero();
        assertThat(LoginAttemptService.computeWait(2, false)).isZero();
    }

    /** Sai 3, 4 lần chờ 30 giây, chưa phải mức khóa. */
    @Test
    void thirdAndFourthFailureWaitThirtySeconds() {
        assertThat(LoginAttemptService.computeWait(3, false)).isEqualTo(Duration.ofSeconds(30));
        assertThat(LoginAttemptService.computeWait(4, false)).isEqualTo(Duration.ofSeconds(30));
        assertThat(LoginAttemptService.isLockLevel(4)).isFalse();
    }

    /** Sai 5 lần khóa 15 phút, mỗi lần sau gấp đôi. */
    @Test
    void lockDoublesFromFifteenMinutes() {
        assertThat(LoginAttemptService.isLockLevel(5)).isTrue();
        assertThat(LoginAttemptService.computeWait(5, false)).isEqualTo(Duration.ofMinutes(15));
        assertThat(LoginAttemptService.computeWait(6, false)).isEqualTo(Duration.ofMinutes(30));
        assertThat(LoginAttemptService.computeWait(7, false)).isEqualTo(Duration.ofMinutes(60));
        assertThat(LoginAttemptService.computeWait(11, false)).isEqualTo(Duration.ofMinutes(960));
    }

    /** Khóa tối đa 24 giờ, kể cả khi bị dò rất nhiều lần (không tràn số). */
    @Test
    void lockCappedAtTwentyFourHours() {
        assertThat(LoginAttemptService.computeWait(12, false)).isEqualTo(Duration.ofHours(24));
        assertThat(LoginAttemptService.computeWait(10_000, false)).isEqualTo(Duration.ofHours(24));
    }

    /** Admin không bị khóa: chưa tới 3 lần sai thì không chờ, từ lần 3 trở đi luôn chỉ chờ 30 giây. */
    @Test
    void adminNeverLocked() {
        assertThat(LoginAttemptService.computeWait(2, true)).isZero();
        assertThat(LoginAttemptService.computeWait(3, true)).isEqualTo(Duration.ofSeconds(30));
        assertThat(LoginAttemptService.computeWait(5, true)).isEqualTo(Duration.ofSeconds(30));
        assertThat(LoginAttemptService.computeWait(500, true)).isEqualTo(Duration.ofSeconds(30));
    }

    /** Thời gian còn lại: hết hạn hoặc null thì 0. */
    @Test
    void remainingWait() {
        assertThat(LoginAttemptService.remainingWait(null, NOW)).isZero();
        assertThat(LoginAttemptService.remainingWait(NOW.minusSeconds(1), NOW)).isZero();
        assertThat(LoginAttemptService.remainingWait(NOW.plusSeconds(20), NOW)).isEqualTo(Duration.ofSeconds(20));
    }

    /** Định danh không tồn tại áp cùng quy tắc chờ, không phân biệt hoa thường. */
    @Test
    void unknownIdentifierFollowsSameRule() {
        LoginAttemptService service = new LoginAttemptService(mock(AccountRepository.class), mock(JavaMailSender.class));
        service.recordUnknownFailure("Ai@Example.com", NOW);
        service.recordUnknownFailure("ai@example.com", NOW);
        assertThat(service.unknownIdentifierWait("ai@example.com", NOW)).isZero();

        service.recordUnknownFailure(" AI@example.com ", NOW);
        assertThat(service.unknownIdentifierWait("ai@example.com", NOW)).isEqualTo(Duration.ofSeconds(30));
        assertThat(service.unknownIdentifierWait("ai@example.com", NOW.plusSeconds(31))).isZero();
    }

    /** Message chờ giống nhau cho mọi định danh, đổi sang phút khi từ 60 giây. */
    @Test
    void throttleMessageFormat() {
        assertThat(AuthServiceImpl.throttleMessage(Duration.ofSeconds(30)))
                .isEqualTo("Bạn đã nhập sai nhiều lần. Vui lòng thử lại sau 30 giây.");
        assertThat(AuthServiceImpl.throttleMessage(Duration.ofMinutes(15)))
                .isEqualTo("Bạn đã nhập sai nhiều lần. Vui lòng thử lại sau 15 phút.");
    }
}
