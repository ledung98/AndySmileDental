package com.andysmiledental.api.service.impl.patient;

import com.andysmiledental.api.dto.request.patient.CreatePatientProfileRequest;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Patient;
import com.andysmiledental.api.repository.AccountRepository;
import com.andysmiledental.api.repository.NationRepository;
import com.andysmiledental.api.repository.PatientProfileRepository;
import com.andysmiledental.api.repository.PatientRepository;
import com.andysmiledental.api.repository.WardRepository;
import com.andysmiledental.api.service.impl.shared.CodeGenerator;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PatientProfileServiceImplTest {

    @Mock AccountRepository accountRepository;
    @Mock PatientProfileRepository patientProfileRepository;
    @Mock NationRepository nationRepository;
    @Mock WardRepository wardRepository;
    @Mock PatientRepository patientRepository;
    @Mock CodeGenerator codeGenerator;
    @InjectMocks PatientProfileServiceImpl service;

    /** CCCD rỗng hoặc chỉ có khoảng trắng phải được lưu là null để không đụng ràng buộc UNIQUE. */
    @Test
    void createProfileStoresBlankIdentityNumberAsNull() {
        Patient saved = createProfileAndCaptureSavedPatient("");
        assertThat(saved.getIdentityNumber()).isNull();
    }

    /** CCCD có khoảng trắng thừa phải được trim trước khi lưu. */
    @Test
    void createProfileTrimsIdentityNumber() {
        Patient saved = createProfileAndCaptureSavedPatient("  0123 ");
        assertThat(saved.getIdentityNumber()).isEqualTo("0123");
    }

    // Dựng request tạo hồ sơ đầu tiên (SELF) với CCCD truyền vào, trả về Patient được gửi xuống repository
    private Patient createProfileAndCaptureSavedPatient(String identityNumber) {
        Account account = Account.builder()
                .accountId("account-1")
                .phoneNumber("0900000000")
                .email("patient@example.com")
                .build();
        when(accountRepository.findById("account-1")).thenReturn(Optional.of(account));
        when(codeGenerator.nextPatientCode()).thenReturn("BN-20261208-0001");

        CreatePatientProfileRequest request = CreatePatientProfileRequest.builder()
                .fullName("Bệnh nhân A")
                .dateOfBirth("1990-01-01")
                .gender(0)
                .identityNumber(identityNumber)
                .build();

        service.createProfile(request, "account-1");

        ArgumentCaptor<Patient> captor = ArgumentCaptor.forClass(Patient.class);
        verify(patientRepository).save(captor.capture());
        return captor.getValue();
    }
}
