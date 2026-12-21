package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.entity.TemporaryUser;
import com.andysmiledental.api.dto.request.auth.VerifyOtpRequest;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.OtpRejectedException;
import com.andysmiledental.api.repository.TemporaryUserRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * NT-02: kiểm thử đơn vị gửi và xác thực OTP (QA-02 TC-AUTH-024, TC-AUTH-026, TC-NFR-017; NFR-02).
 * Phần đồng thời thật (BUG-OTP-01, DEF-01) kiểm bằng script NT-03 trên Backend đang chạy.
 */
class OtpServiceImplTest {

    private static final String PHONE = "0909000111";

    private static TemporaryUser session(int attempts, LocalDateTime expiresAt) {
        return TemporaryUser.builder().temporaryUserId("tu-1").phoneNumber(PHONE)
                .otpHash("hash").otpAttemptCount(attempts).otpExpiresAt(expiresAt).used(false).build();
    }

    @Nested
    @ExtendWith(MockitoExtension.class)
    class AttemptCounter {

        @Mock EntityManager entityManager;
        @InjectMocks OtpAttemptService attemptService;

        @Test
        void def01_recordFailureSharesCallerTransaction() throws NoSuchMethodException {
            Transactional tx = OtpAttemptService.class.getMethod("recordFailure", TemporaryUser.class)
                    .getAnnotation(Transactional.class);
            // DEF-01: không mở transaction thứ hai, mỗi request verify chỉ giữ một kết nối DB
            assertThat(tx).isNotNull();
            assertThat(tx.propagation()).isEqualTo(Propagation.MANDATORY);
        }

        @Test
        void tcAuth026_wrongOtpIsNotRolledBackOnBothVerifyLayers() throws NoSuchMethodException {
            // Số lần sai phải được commit dù request trả lỗi: cả hai tầng verify không rollback OtpRejectedException
            Transactional otpTx = OtpServiceImpl.class.getMethod("verifyOtp", String.class, String.class)
                    .getAnnotation(Transactional.class);
            Transactional authTx = AuthServiceImpl.class.getMethod("verifyOtp", VerifyOtpRequest.class)
                    .getAnnotation(Transactional.class);
            assertThat(otpTx.noRollbackFor()).contains(OtpRejectedException.class);
            assertThat(authTx.noRollbackFor()).contains(OtpRejectedException.class);
        }

        @Test
        void tcAuth026_lockRefreshesRowWithPessimisticWrite() {
            TemporaryUser tu = session(0, LocalDateTime.now().plusMinutes(5));

            attemptService.lockForVerification(tu);

            verify(entityManager).refresh(tu, LockModeType.PESSIMISTIC_WRITE);
        }

        @Test
        void tcAuth026_firstFailureIncrements() {
            TemporaryUser tu = session(0, LocalDateTime.now().plusMinutes(5));

            int attempts = attemptService.recordFailure(tu);

            assertThat(attempts).isEqualTo(1);
            assertThat(tu.getOtpAttemptCount()).isEqualTo(1);
            assertThat(tu.getOtpExpiresAt()).isAfter(LocalDateTime.now());
            verify(entityManager).flush();
        }

        @Test
        void tcAuth026_thirdFailureExpiresOtpImmediately() {
            TemporaryUser tu = session(2, LocalDateTime.now().plusMinutes(5));

            int attempts = attemptService.recordFailure(tu);

            assertThat(attempts).isEqualTo(3);
            assertThat(tu.getOtpExpiresAt()).isBeforeOrEqualTo(LocalDateTime.now());
        }

        @Test
        void tcAuth025_countNeverExceedsMaximum() {
            TemporaryUser tu = session(3, LocalDateTime.now().minusSeconds(1));

            assertThat(attemptService.recordFailure(tu)).isEqualTo(OtpAttemptService.MAX_OTP_ATTEMPTS);
            assertThat(tu.getOtpAttemptCount()).isEqualTo(OtpAttemptService.MAX_OTP_ATTEMPTS);
        }
    }

    @Nested
    @ExtendWith(MockitoExtension.class)
    class Verify {

        @Mock TemporaryUserRepository temporaryUserRepository;
        @Mock JavaMailSender mailSender;
        @Mock PasswordEncoder passwordEncoder;
        @Mock OtpAttemptService otpAttemptService;
        @InjectMocks OtpServiceImpl otpService;

        private void currentSession(TemporaryUser tu) {
            when(temporaryUserRepository.findTopByPhoneNumberAndUsedFalseOrderByCreatedAtDesc(PHONE))
                    .thenReturn(Optional.of(tu));
        }

        @Test
        void correctOtpMarksSessionUsed() {
            TemporaryUser tu = session(0, LocalDateTime.now().plusMinutes(5));
            currentSession(tu);
            when(passwordEncoder.matches("123456", "hash")).thenReturn(true);

            assertThat(otpService.verifyOtp(PHONE, "123456")).isTrue();
            assertThat(tu.isUsed()).isTrue();
            assertThat(tu.getVerifiedAt()).isNotNull();
            verify(otpAttemptService).lockForVerification(tu);
            verify(otpAttemptService, never()).recordFailure(any());
        }

        @Test
        void tcAuthM04_firstWrongOtpIsCountedAndReportsTwoLeft() {
            currentSession(session(0, LocalDateTime.now().plusMinutes(5)));
            when(passwordEncoder.matches("000000", "hash")).thenReturn(false);
            when(otpAttemptService.recordFailure(any())).thenReturn(1);

            assertThatThrownBy(() -> otpService.verifyOtp(PHONE, "000000"))
                    .isInstanceOf(OtpRejectedException.class)
                    .hasMessageContaining("Còn 2 lần thử");
            verify(otpAttemptService).recordFailure(any());
            verify(temporaryUserRepository, never()).save(any());
        }

        @Test
        void tcAuthM05_thirdWrongOtpReportsExhausted() {
            currentSession(session(2, LocalDateTime.now().plusMinutes(5)));
            when(passwordEncoder.matches("000000", "hash")).thenReturn(false);
            when(otpAttemptService.recordFailure(any())).thenReturn(3);

            assertThatThrownBy(() -> otpService.verifyOtp(PHONE, "000000"))
                    .isInstanceOf(OtpRejectedException.class)
                    .hasMessageContaining("quá 3 lần");
        }

        @Test
        void tcAuthM05_correctOtpAfterThreeFailuresIsRejectedWithoutComparing() {
            currentSession(session(3, LocalDateTime.now().plusMinutes(5)));

            assertThatThrownBy(() -> otpService.verifyOtp(PHONE, "123456"))
                    .isInstanceOf(BadRequestException.class)
                    .hasMessageContaining("yêu cầu mã OTP mới");
            verify(passwordEncoder, never()).matches(anyString(), anyString());
        }

        @Test
        void tcAuth025_sessionUsedByConcurrentRequestIsRejectedAfterLock() {
            TemporaryUser tu = session(0, LocalDateTime.now().plusMinutes(5));
            currentSession(tu);
            // Request khác đã xác thực xong trong lúc request này chờ khóa dòng
            doAnswer(inv -> { tu.setUsed(true); return null; }).when(otpAttemptService).lockForVerification(tu);

            assertThatThrownBy(() -> otpService.verifyOtp(PHONE, "123456"))
                    .isInstanceOf(BadRequestException.class)
                    .hasMessageContaining("đã được xác thực");
            verify(passwordEncoder, never()).matches(anyString(), anyString());
        }

        @Test
        void tcAuth025_countReadAfterLockBlocksFourthConcurrentAttempt() {
            TemporaryUser tu = session(2, LocalDateTime.now().plusMinutes(5));
            currentSession(tu);
            // Lúc đọc ban đầu còn 2, nhưng sau khi chờ khóa thì request khác đã ghi lần sai thứ 3
            doAnswer(inv -> { tu.setOtpAttemptCount(3); return null; }).when(otpAttemptService).lockForVerification(tu);

            assertThatThrownBy(() -> otpService.verifyOtp(PHONE, "000000"))
                    .isInstanceOf(BadRequestException.class)
                    .hasMessageContaining("yêu cầu mã OTP mới");
            verify(otpAttemptService, never()).recordFailure(any());
        }

        @Test
        void tcAuthM07_expiredOtpIsRejected() {
            currentSession(session(0, LocalDateTime.now().minusSeconds(1)));

            assertThatThrownBy(() -> otpService.verifyOtp(PHONE, "123456"))
                    .isInstanceOf(BadRequestException.class)
                    .hasMessageContaining("hết hạn");
            verify(passwordEncoder, never()).matches(anyString(), anyString());
        }

        @Test
        void unknownSessionIsRejected() {
            when(temporaryUserRepository.findTopByPhoneNumberAndUsedFalseOrderByCreatedAtDesc(PHONE))
                    .thenReturn(Optional.empty());

            assertThatThrownBy(() -> otpService.verifyOtp(PHONE, "123456"))
                    .isInstanceOf(BadRequestException.class)
                    .hasMessageContaining("Không tìm thấy phiên đăng ký");
        }

        @Test
        void tcAuthM06_fourthSendWithinOneHourIsBlockedAndNoMailSent() {
            when(temporaryUserRepository.countByPhoneNumberAndUsedFalseAndLastSentAtAfter(eq(PHONE), any()))
                    .thenReturn(3L);

            assertThatThrownBy(() -> otpService.sendOtp(PHONE, "a@test.local", "pw-hash"))
                    .isInstanceOf(BadRequestException.class)
                    .hasMessageContaining("quá 3 lần trong 1 giờ");
            verify(mailSender, never()).send(any(SimpleMailMessage.class));
            verify(temporaryUserRepository, never()).save(any());
        }

        @Test
        void tcNfr017_sentOtpIsSixDigitsStoredOnlyAsHashWithFiveMinuteExpiry() {
            when(temporaryUserRepository.countByPhoneNumberAndUsedFalseAndLastSentAtAfter(eq(PHONE), any()))
                    .thenReturn(2L);
            when(passwordEncoder.encode(anyString())).thenReturn("$2a$hashed");
            LocalDateTime before = LocalDateTime.now();

            otpService.sendOtp(PHONE, "a@test.local", "pw-hash");

            ArgumentCaptor<String> plain = ArgumentCaptor.forClass(String.class);
            verify(passwordEncoder).encode(plain.capture());
            assertThat(plain.getValue()).matches("\\d{6}");

            ArgumentCaptor<TemporaryUser> saved = ArgumentCaptor.forClass(TemporaryUser.class);
            verify(temporaryUserRepository).save(saved.capture());
            TemporaryUser tu = saved.getValue();
            assertThat(tu.getOtpHash()).isEqualTo("$2a$hashed").doesNotContain(plain.getValue());
            assertThat(tu.getOtpAttemptCount()).isZero();
            assertThat(tu.getOtpExpiresAt()).isBetween(before.plusMinutes(5), LocalDateTime.now().plusMinutes(5));

            ArgumentCaptor<SimpleMailMessage> mail = ArgumentCaptor.forClass(SimpleMailMessage.class);
            verify(mailSender).send(mail.capture());
            assertThat(mail.getValue().getText()).contains(plain.getValue());
        }
    }
}
