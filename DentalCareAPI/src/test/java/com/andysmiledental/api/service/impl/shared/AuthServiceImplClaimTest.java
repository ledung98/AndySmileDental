package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.dto.request.auth.VerifyOtpRequest;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Patient;
import com.andysmiledental.api.entity.PatientProfile;
import com.andysmiledental.api.entity.Role;
import com.andysmiledental.api.entity.TemporaryUser;
import com.andysmiledental.api.repository.AccountRepository;
import com.andysmiledental.api.repository.PatientProfileRepository;
import com.andysmiledental.api.repository.PatientRepository;
import com.andysmiledental.api.repository.RoleRepository;
import com.andysmiledental.api.repository.TemporaryUserRepository;
import com.andysmiledental.api.security.JwtTokenProvider;
import com.andysmiledental.api.service.interfaces.shared.IOtpService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** TASK-S1: đăng ký bằng số điện thoại của bệnh nhân walk-in không được tự gắn hồ sơ cũ nếu email không khớp. */
@ExtendWith(MockitoExtension.class)
class AuthServiceImplClaimTest {

    private static final String PHONE = "0900000001";

    @Mock AccountRepository accountRepository;
    @Mock RoleRepository roleRepository;
    @Mock PatientRepository patientRepository;
    @Mock PatientProfileRepository patientProfileRepository;
    @Mock TemporaryUserRepository temporaryUserRepository;
    @Mock PasswordEncoder passwordEncoder;
    @Mock JwtTokenProvider jwtTokenProvider;
    @Mock IOtpService otpService;
    @Mock LoginAttemptService loginAttemptService;
    @InjectMocks AuthServiceImpl service;

    private VerifyOtpRequest request;

    // Chuẩn bị phiên đăng ký đã xác minh OTP với email của người đăng ký
    @BeforeEach
    void setUp() {
        request = new VerifyOtpRequest();
        request.setPhoneNumber(PHONE);
        request.setOtp("123456");
    }

    // Giả lập phiên đăng ký với email cho trước và role PATIENT có sẵn
    private void givenRegistration(String registeredEmail) {
        TemporaryUser tempUser = TemporaryUser.builder()
                .temporaryUserId("temp-1")
                .phoneNumber(PHONE)
                .email(registeredEmail)
                .passwordHash("hash")
                .build();
        when(temporaryUserRepository.findTopByPhoneNumberAndUsedFalseOrderByCreatedAtDesc(PHONE))
                .thenReturn(Optional.of(tempUser));
        when(roleRepository.findByRoleName("PATIENT")).thenReturn(Optional.of(mock(Role.class)));
    }

    // Giả lập bệnh nhân walk-in cùng số điện thoại với email cho trước
    private Patient givenWalkInPatient(String patientEmail) {
        Patient patient = Patient.builder().patientId("patient-1").phoneNumber(PHONE).email(patientEmail).build();
        when(patientRepository.findByPhoneNumberAndDeletedFalse(PHONE)).thenReturn(Optional.of(patient));
        return patient;
    }

    /** (a) Cùng số điện thoại nhưng email khác: không gắn hồ sơ. */
    @Test
    void samePhoneDifferentEmailDoesNotClaim() {
        givenRegistration("attacker@example.com");
        givenWalkInPatient("victim@example.com");

        service.verifyOtp(request);

        verify(patientProfileRepository, never()).findByPatientAndAccountIsNull(any());
        verify(patientProfileRepository, never()).save(any());
    }

    /** (b) Cùng số điện thoại và email trùng (khác hoa thường, có khoảng trắng): gắn hồ sơ. */
    @Test
    void samePhoneMatchingEmailClaims() {
        givenRegistration("  Owner@Example.com ");
        Patient patient = givenWalkInPatient("owner@example.com");
        PatientProfile profile = PatientProfile.builder().patientProfileId("profile-1").patient(patient).build();
        when(patientProfileRepository.findByPatientAndAccountIsNull(patient)).thenReturn(List.of(profile));
        // Code dùng bản trả về của save (Spring Data có thể merge), nên mock phải trả lại chính đối số
        when(accountRepository.save(any(Account.class))).thenAnswer(inv -> inv.getArgument(0));

        service.verifyOtp(request);

        ArgumentCaptor<Account> savedAccount = ArgumentCaptor.forClass(Account.class);
        verify(accountRepository).save(savedAccount.capture());
        verify(patientProfileRepository).save(profile);
        assertThat(profile.getAccount()).isSameAs(savedAccount.getValue());
    }

    /** (c) Hồ sơ cũ không có email: không gắn. */
    @Test
    void patientWithoutEmailIsNotClaimed() {
        givenRegistration("someone@example.com");
        givenWalkInPatient("   ");

        service.verifyOtp(request);

        verify(patientProfileRepository, never()).findByPatientAndAccountIsNull(any());
        verify(patientProfileRepository, never()).save(any());
    }
}
