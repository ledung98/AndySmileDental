package com.andysmiledental.api.service.impl.admin;

import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Patient;
import com.andysmiledental.api.entity.PatientProfile;
import com.andysmiledental.api.repository.AccountRepository;
import com.andysmiledental.api.repository.PatientProfileRepository;
import com.andysmiledental.api.repository.PatientRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminPatientUnlockTest {

    @Mock PatientRepository patientRepository;
    @Mock PatientProfileRepository patientProfileRepository;
    @Mock AccountRepository accountRepository;
    @InjectMocks AdminPatientServiceImpl service;

    @Test
    void unlockingResetsConsecutiveNoshowButPreservesLifetimeCount() {
        Patient patient = Patient.builder().patientId("patient-1").build();
        Account account = Account.builder().accountId("account-1").locked(true)
                .noshowCount(5).consecutiveNoshowCount(3).noshowUnlockCount(2).build();
        PatientProfile profile = PatientProfile.builder().patient(patient).account(account).build();
        when(patientRepository.findById("patient-1")).thenReturn(Optional.of(patient));
        when(patientProfileRepository.findByPatient(patient)).thenReturn(List.of(profile));

        service.unlockAccount("patient-1");

        assertThat(account.isLocked()).isFalse();
        assertThat(account.getConsecutiveNoshowCount()).isZero();
        assertThat(account.getNoshowCount()).isEqualTo(5);
        assertThat(account.getNoshowUnlockCount()).isEqualTo(3);
        verify(accountRepository).save(account);
    }
}
