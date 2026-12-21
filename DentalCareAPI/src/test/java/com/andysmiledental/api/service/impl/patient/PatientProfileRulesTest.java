package com.andysmiledental.api.service.impl.patient;

import com.andysmiledental.api.dto.request.patient.CreatePatientProfileRequest;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Patient;
import com.andysmiledental.api.entity.PatientProfile;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.repository.AccountRepository;
import com.andysmiledental.api.repository.NationRepository;
import com.andysmiledental.api.repository.PatientProfileRepository;
import com.andysmiledental.api.repository.PatientRepository;
import com.andysmiledental.api.repository.WardRepository;
import com.andysmiledental.api.service.impl.shared.CodeGenerator;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Kiểm tra quy tắc hồ sơ bệnh nhân (US-04).
 * AC1: tài khoản đã có hồ sơ chính thì không tạo thêm hồ sơ chính.
 * AC2: khôi phục hồ sơ người thân đã xóa mềm.
 */
@ExtendWith(MockitoExtension.class)
class PatientProfileRulesTest {

    @Mock PatientProfileRepository patientProfileRepository;
    @Mock AccountRepository accountRepository;
    @Mock NationRepository nationRepository;
    @Mock WardRepository wardRepository;
    @Mock PatientRepository patientRepository;
    @Mock CodeGenerator codeGenerator;
    @InjectMocks PatientProfileServiceImpl service;

    @Test
    void secondSelfProfileIsRejected() {
        Account account = Account.builder().accountId("acc-1").build();
        when(accountRepository.findById("acc-1")).thenReturn(Optional.of(account));
        when(patientProfileRepository.countByAccountAndDeletedFalse(account)).thenReturn(1L);

        CreatePatientProfileRequest request = CreatePatientProfileRequest.builder()
                .fullName("Người thân").dateOfBirth("1990-01-01").gender(1)
                .relationshipType(0).build();

        assertThatThrownBy(() -> service.createProfile(request, "acc-1"))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("1 hồ sơ chính");
        verify(patientRepository, never()).save(any());
    }

    @Test
    void deletedRelativeProfileCanBeRestored() {
        Account account = Account.builder().accountId("acc-1").build();
        Patient patient = Patient.builder().patientId("p-1").fullName("Người thân").build();
        PatientProfile deleted = PatientProfile.builder().patientProfileId("pp-1")
                .patient(patient).account(account).relationshipType(1).deleted(true).build();
        when(accountRepository.findById("acc-1")).thenReturn(Optional.of(account));
        when(patientProfileRepository.findByPatientProfileIdAndAccount("pp-1", account))
                .thenReturn(Optional.of(deleted));

        service.restoreProfile("pp-1", "acc-1");

        assertThat(deleted.isDeleted()).isFalse();
        verify(patientProfileRepository).save(deleted);
    }
}
