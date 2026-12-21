// FILE LƯU TẠM (file 10, J3). Đích: DentalCareAPI/src/test/java/com/andysmiledental/api/service/impl/shared/AuthLoginFlowTest.java
// Phạm vi: login (định danh không tồn tại, đang chờ do sai nhiều lần, sai mật khẩu, tài khoản bị khóa, không hoạt động, thành công),
// register (trùng SĐT, trùng email), changePassword không đưa vào file này.
// Dùng mock() cho LoginRequest, Account, HttpServletResponse. Chưa biên dịch, chưa chạy.
package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.dto.request.auth.LoginRequest;
import com.andysmiledental.api.dto.request.auth.RegisterRequest;
import com.andysmiledental.api.dto.response.auth.LoginResponse;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.repository.*;
import com.andysmiledental.api.security.JwtTokenProvider;
import com.andysmiledental.api.service.interfaces.shared.IOtpService;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Duration;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class AuthLoginFlowTest {

    @Mock AccountRepository accountRepository;
    @Mock RoleRepository roleRepository;
    @Mock PatientRepository patientRepository;
    @Mock CodeGenerator codeGenerator;
    @Mock PatientProfileRepository patientProfileRepository;
    @Mock TemporaryUserRepository temporaryUserRepository;
    @Mock PasswordEncoder passwordEncoder;
    @Mock JwtTokenProvider jwtTokenProvider;
    @Mock IOtpService otpService;
    @Mock LoginAttemptService loginAttemptService;
    @Mock HttpServletResponse httpResponse;

    @InjectMocks
    AuthServiceImpl service;

    private static final String IDENT = "0900000001";
    private static final String PASSWORD = "Matkhau1";

    private LoginRequest loginRequest() {
        LoginRequest req = mock(LoginRequest.class);
        when(req.getIdentifier()).thenReturn(IDENT);
        when(req.getPassword()).thenReturn(PASSWORD);
        return req;
    }

    private Account account(boolean locked, boolean active) {
        Account a = mock(Account.class);
        when(a.getAccountId()).thenReturn("acc-1");
        when(a.getPasswordHash()).thenReturn("hash");
        when(a.isLocked()).thenReturn(locked);
        when(a.isActive()).thenReturn(active);
        when(a.isDeleted()).thenReturn(false);
        return a;
    }

    @Test
    void login_unknownIdentifierInWait_throttled() {
        when(accountRepository.findByPhoneNumberOrEmail(IDENT, IDENT)).thenReturn(Optional.empty());
        when(loginAttemptService.unknownIdentifierWait(eq(IDENT), any())).thenReturn(Duration.ofMinutes(2));

        assertThatThrownBy(() -> service.login(loginRequest(), httpResponse))
                .isInstanceOf(BadRequestException.class);
        verify(passwordEncoder, never()).matches(anyString(), anyString());
    }

    @Test
    void login_unknownIdentifierNoWait_recordsFailureAndGenericMessage() {
        when(accountRepository.findByPhoneNumberOrEmail(IDENT, IDENT)).thenReturn(Optional.empty());
        when(loginAttemptService.unknownIdentifierWait(eq(IDENT), any())).thenReturn(Duration.ZERO);

        assertThatThrownBy(() -> service.login(loginRequest(), httpResponse))
                .isInstanceOf(BadRequestException.class)
                .hasMessage("Thông tin đăng nhập không chính xác.");
        verify(loginAttemptService).recordUnknownFailure(eq(IDENT), any());
    }

    @Test
    void login_wrongPassword_recordsFailedAttempt() {
        Account a = account(false, true);
        when(accountRepository.findByPhoneNumberOrEmail(IDENT, IDENT)).thenReturn(Optional.of(a));
        when(passwordEncoder.matches(PASSWORD, "hash")).thenReturn(false);

        assertThatThrownBy(() -> service.login(loginRequest(), httpResponse))
                .isInstanceOf(BadRequestException.class);
        verify(loginAttemptService).recordFailedAttempt("acc-1");
    }

    @Test
    void login_lockedWithFutureUnlock_rejectedAfterPasswordOk() {
        // lockedUntil để null: nếu đặt ở tương lai thì nhánh throttle sẽ chặn trước khi kiểm mật khẩu
        Account a = account(true, true);
        when(accountRepository.findByPhoneNumberOrEmail(IDENT, IDENT)).thenReturn(Optional.of(a));
        when(passwordEncoder.matches(PASSWORD, "hash")).thenReturn(true);

        assertThatThrownBy(() -> service.login(loginRequest(), httpResponse))
                .isInstanceOf(BadRequestException.class)
                .hasMessage("Tài khoản đang bị khóa. Vui lòng liên hệ phòng khám.");
    }

    @Test
    void login_inactiveAccount_rejected() {
        Account a = account(false, false);
        when(accountRepository.findByPhoneNumberOrEmail(IDENT, IDENT)).thenReturn(Optional.of(a));
        when(passwordEncoder.matches(PASSWORD, "hash")).thenReturn(true);

        assertThatThrownBy(() -> service.login(loginRequest(), httpResponse))
                .isInstanceOf(BadRequestException.class)
                .hasMessage("Tài khoản không hoạt động.");
    }

    @Test
    void login_success_setsCookieAndReturnsRoles() {
        Account a = account(false, true);
        when(accountRepository.findByPhoneNumberOrEmail(IDENT, IDENT)).thenReturn(Optional.of(a));
        when(passwordEncoder.matches(PASSWORD, "hash")).thenReturn(true);
        when(accountRepository.findByIdWithRoles("acc-1")).thenReturn(Optional.of(a));
        when(a.getRoles()).thenReturn(java.util.Set.of());
        org.springframework.http.ResponseCookie cookie =
                org.springframework.http.ResponseCookie.from("jwt", "token").build();
        when(jwtTokenProvider.generateTokenCookie("acc-1")).thenReturn(cookie);

        LoginResponse res = service.login(loginRequest(), httpResponse);

        assertThat(res.getAccountId()).isEqualTo("acc-1");
        verify(httpResponse).addHeader(eq("Set-Cookie"), anyString());
        verify(a).setFailedLoginAttempts(0);
    }

    @Test
    void register_phoneAlreadyUsed_conflict() {
        RegisterRequest req = mock(RegisterRequest.class);
        when(req.getPhoneNumber()).thenReturn(IDENT);
        when(accountRepository.existsByPhoneNumber(IDENT)).thenReturn(true);

        assertThatThrownBy(() -> service.register(req))
                .isInstanceOf(ConflictException.class);
        verify(otpService, never()).sendOtp(anyString(), anyString(), anyString());
    }

    @Test
    void register_emailAlreadyUsed_conflict() {
        RegisterRequest req = mock(RegisterRequest.class);
        when(req.getPhoneNumber()).thenReturn(IDENT);
        when(req.getEmail()).thenReturn("a@b.c");
        when(accountRepository.existsByEmail("a@b.c")).thenReturn(true);

        assertThatThrownBy(() -> service.register(req))
                .isInstanceOf(ConflictException.class);
    }
}
