// FILE LƯU TẠM (file 13). Đích: DentalCareAPI/src/test/java/com/andysmiledental/api/service/impl/receptionist/ReceptionistBookingBoundaryTest.java
// Phạm vi: checkIn (booking không ở BOOKED, sai ngày khám, không tìm thấy booking, không tìm thấy lễ tân), replay idempotency.
// Chưa biên dịch, chưa chạy. Nhánh check-in thành công không đưa vào vì cần QueueCommandService thật.
package com.andysmiledental.api.service.impl.receptionist;

import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.DoctorSchedule;
import com.andysmiledental.api.entity.Patient;
import com.andysmiledental.api.entity.PatientProfile;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.*;
import com.andysmiledental.api.service.impl.shared.IdempotencyService;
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
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ReceptionistBookingBoundaryTest {

    @Mock BookingRepository bookingRepository;
    @Mock BookingStatusHistoryRepository bookingStatusHistoryRepository;
    @Mock DoctorScheduleRepository doctorScheduleRepository;
    @Mock AccountRepository accountRepository;
    @Mock QueueEntryRepository queueEntryRepository;
    @Mock IdempotencyService idempotencyService;

    @InjectMocks
    ReceptionistBookingServiceImpl service;

    private static final String BOOKING = "booking-001";
    private static final String RECEPTION = "acc-rec";

    private void freshIdempotency(boolean replay) {
        IdempotencyService.IdempotencyDecision d = mock(IdempotencyService.IdempotencyDecision.class);
        when(d.replay()).thenReturn(replay);
        when(idempotencyService.begin(any(), any(), any(), any())).thenReturn(d);
    }

    private Booking bookedAt(int status, LocalDate workDate) {
        DoctorSchedule schedule = mock(DoctorSchedule.class);
        when(schedule.getWorkDate()).thenReturn(workDate);
        when(schedule.getDoctorScheduleId()).thenReturn("sched-001");
        when(schedule.getDoctor()).thenReturn(mock(Staff.class));
        PatientProfile profile = mock(PatientProfile.class);
        when(profile.getPatient()).thenReturn(mock(Patient.class));
        Booking b = mock(Booking.class);
        when(b.getBookingStatus()).thenReturn(status);
        when(b.getDoctorSchedule()).thenReturn(schedule);
        when(b.getPatientProfile()).thenReturn(profile);
        return b;
    }

    @Test
    void checkIn_bookingMissing_notFound() {
        freshIdempotency(false);
        when(bookingRepository.findByIdWithLock(BOOKING)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.checkIn(BOOKING, RECEPTION, null))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void checkIn_receptionistMissing_notFound() {
        freshIdempotency(false);
        when(bookingRepository.findByIdWithLock(BOOKING)).thenAnswer(inv -> Optional.of(bookedAt(1, LocalDate.now())));
        when(accountRepository.findById(RECEPTION)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.checkIn(BOOKING, RECEPTION, null))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void checkIn_bookingNotBooked_rejected() {
        freshIdempotency(false);
        when(bookingRepository.findByIdWithLock(BOOKING)).thenAnswer(inv -> Optional.of(bookedAt(2, LocalDate.now())));
        when(accountRepository.findById(RECEPTION)).thenReturn(Optional.of(mock(Account.class)));

        assertThatThrownBy(() -> service.checkIn(BOOKING, RECEPTION, null))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void checkIn_wrongDay_rejected() {
        freshIdempotency(false);
        when(bookingRepository.findByIdWithLock(BOOKING))
                .thenAnswer(inv -> Optional.of(bookedAt(1, LocalDate.now().plusDays(1))));
        when(accountRepository.findById(RECEPTION)).thenReturn(Optional.of(mock(Account.class)));

        assertThatThrownBy(() -> service.checkIn(BOOKING, RECEPTION, null))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void checkIn_replayedKey_returnsSameBookingWithoutChangingStatus() {
        freshIdempotency(true);
        Booking b = bookedAt(2, LocalDate.now());
        when(bookingRepository.findByIdWithLock(BOOKING)).thenReturn(Optional.of(b));

        service.checkIn(BOOKING, RECEPTION, "key-1");

        verify(b, never()).setCheckedInAt(any());
        verify(accountRepository, never()).findById(any());
    }
}
