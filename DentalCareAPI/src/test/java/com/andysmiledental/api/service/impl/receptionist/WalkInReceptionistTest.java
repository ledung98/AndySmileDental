// FILE LƯU TẠM (file 19, J8). Đích: DentalCareAPI/src/test/java/com/andysmiledental/api/service/impl/receptionist/WalkInReceptionistTest.java
// Phạm vi: searchPatients (từ khóa trống), unlockAccount (quyền thao tác và trạng thái khóa), getAvailableSlots (gọi được với dữ liệu rỗng).
// Chưa biên dịch, chưa chạy.
package com.andysmiledental.api.service.impl.receptionist;

import com.andysmiledental.api.dto.request.receptionist.UnlockAccountRequest;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.*;
import com.andysmiledental.api.service.impl.shared.IdempotencyService;
import com.andysmiledental.api.sse.BookingSsePublisher;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.time.LocalDate;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class WalkInReceptionistTest {

    @Mock PatientRepository patientRepository;
    @Mock PatientProfileRepository patientProfileRepository;
    @Mock DoctorScheduleRepository doctorScheduleRepository;
    @Mock BookingRepository bookingRepository;
    @Mock BookingStatusHistoryRepository bookingStatusHistoryRepository;
    @Mock AccountRepository accountRepository;
    @Mock AccountUnlockLogRepository accountUnlockLogRepository;
    @Mock IdempotencyService idempotencyService;
    @Mock BookingSsePublisher bookingSsePublisher;

    @InjectMocks
    ReceptionistServiceImpl service;

    @Test
    void searchPatients_blankKeyword_rejected() {
        assertThatThrownBy(() -> service.searchPatients("   "))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> service.searchPatients(null))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void unlockAccount_targetMissing_notFound() {
        when(accountRepository.findById("acc-404")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.unlockAccount("acc-404", new UnlockAccountRequest(), "op-1"))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void unlockAccount_operatorMissing_notFound() {
        Account target = mock(Account.class);
        when(accountRepository.findById("acc-1")).thenReturn(Optional.of(target));
        when(accountRepository.findById("op-404")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.unlockAccount("acc-1", new UnlockAccountRequest(), "op-404"))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void unlockAccount_notLocked_rejected() {
        Account target = mock(Account.class);
        when(target.isLocked()).thenReturn(false);
        when(accountRepository.findById("acc-1")).thenReturn(Optional.of(target));
        when(accountRepository.findById("op-1")).thenReturn(Optional.of(mock(Account.class)));

        assertThatThrownBy(() -> service.unlockAccount("acc-1", new UnlockAccountRequest(), "op-1"))
                .isInstanceOf(BadRequestException.class);
        verify(accountRepository, never()).save(any());
    }

    @Test
    void getAvailableSlots_noSchedules_returnsEmpty() {
        assertThat(service.getAvailableSlots(LocalDate.now().plusDays(1), 1)).isEmpty();
    }
}
