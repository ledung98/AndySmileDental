package com.andysmiledental.api.service.impl.receptionist;

import com.andysmiledental.api.dto.request.receptionist.WalkInBookingRequest;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.DentalService;
import com.andysmiledental.api.entity.DoctorSchedule;
import com.andysmiledental.api.entity.Patient;
import com.andysmiledental.api.entity.PatientProfile;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.repository.AccountRepository;
import com.andysmiledental.api.repository.BookingRepository;
import com.andysmiledental.api.repository.BookingStatusHistoryRepository;
import com.andysmiledental.api.repository.DoctorScheduleRepository;
import com.andysmiledental.api.repository.PatientProfileRepository;
import com.andysmiledental.api.repository.PatientRepository;
import com.andysmiledental.api.service.impl.shared.CodeGenerator;
import com.andysmiledental.api.service.impl.shared.IdempotencyService;
import com.andysmiledental.api.service.impl.shared.QueueCommandService;
import com.andysmiledental.api.sse.BookingSsePublisher;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ReceptionistArrivalNoshowResetTest {

    @Mock BookingRepository bookingRepository;
    @Mock BookingStatusHistoryRepository bookingStatusHistoryRepository;
    @Mock DoctorScheduleRepository doctorScheduleRepository;
    @Mock AccountRepository accountRepository;
    @Mock PatientProfileRepository patientProfileRepository;
    @Mock PatientRepository patientRepository;
    @Mock IdempotencyService idempotencyService;
    @Mock QueueCommandService queueCommandService;
    @Mock BookingSsePublisher bookingSsePublisher;
    @Mock CodeGenerator codeGenerator;
    @InjectMocks ReceptionistBookingServiceImpl bookingService;
    @InjectMocks ReceptionistServiceImpl receptionistService;

    @Test
    void checkInResetsConsecutiveCountAndPreservesOtherAccountFields() {
        Account patientAccount = patientAccount();
        DoctorSchedule slot = slot();
        Booking booking = bookedVisit(profile(patientAccount), slot);
        stubNewCheckIn(booking, slot);

        bookingService.checkIn("booking-1", "receptionist-1", "key-1");

        assertThat(booking.getBookingStatus()).isEqualTo(2);
        assertThat(patientAccount.getConsecutiveNoshowCount()).isZero();
        assertThat(patientAccount.getNoshowCount()).isEqualTo(4);
        assertThat(patientAccount.getNoshowUnlockCount()).isEqualTo(1);
        assertThat(patientAccount.isLocked()).isFalse();
        verify(accountRepository).save(patientAccount);
    }

    @Test
    void checkInWithoutPatientAccountDoesNotSaveAnAccount() {
        DoctorSchedule slot = slot();
        Booking booking = bookedVisit(profile(null), slot);
        stubNewCheckIn(booking, slot);

        bookingService.checkIn("booking-1", "receptionist-1", "key-1");

        assertThat(booking.getBookingStatus()).isEqualTo(2);
        verify(accountRepository, never()).save(any(Account.class));
    }

    @Test
    void walkInWithPatientAccountResetsConsecutiveCount() {
        Account patientAccount = patientAccount();
        PatientProfile profile = profile(patientAccount);
        DoctorSchedule slot = slot();
        Account receptionist = Account.builder().accountId("receptionist-1").build();
        WalkInBookingRequest request = new WalkInBookingRequest();
        request.setPatientProfileId("profile-1");
        request.setDoctorScheduleId("slot-1");
        when(accountRepository.findByIdWithLock("receptionist-1")).thenReturn(Optional.of(receptionist));
        when(idempotencyService.begin("receptionist-1", "CREATE_WALK_IN", "key-1",
                "patientProfileId=profile-1&doctorScheduleId=slot-1&note="))
                .thenReturn(new IdempotencyService.IdempotencyDecision(null, false));
        when(patientProfileRepository.findById("profile-1")).thenReturn(Optional.of(profile));
        when(patientRepository.findByIdWithLock("patient-1")).thenReturn(Optional.of(profile.getPatient()));
        when(doctorScheduleRepository.findByIdWithLock("slot-1")).thenReturn(Optional.of(slot));
        when(accountRepository.findByStaff_StaffId("doctor-1")).thenReturn(Optional.empty());
        when(codeGenerator.nextBookingCode()).thenReturn("AND-20261208-0001");

        var response = receptionistService.createWalkInBooking(request, "receptionist-1", "key-1");

        assertThat(response.getBookingStatus()).isEqualTo(2);
        assertThat(patientAccount.getConsecutiveNoshowCount()).isZero();
        assertThat(patientAccount.getNoshowCount()).isEqualTo(4);
        assertThat(patientAccount.getNoshowUnlockCount()).isEqualTo(1);
        assertThat(patientAccount.isLocked()).isFalse();
        verify(accountRepository).save(patientAccount);
    }

    @Test
    void replayedCheckInDoesNotChangePatientAccount() {
        Account patientAccount = patientAccount();
        Booking booking = bookedVisit(profile(patientAccount), slot());
        booking.setBookingStatus(2);
        when(bookingRepository.findByIdWithLock("booking-1")).thenReturn(Optional.of(booking));
        when(idempotencyService.begin("receptionist-1", "CHECK_IN", "key-1", "bookingId=booking-1"))
                .thenReturn(new IdempotencyService.IdempotencyDecision(null, true));

        bookingService.checkIn("booking-1", "receptionist-1", "key-1");

        assertThat(patientAccount.getConsecutiveNoshowCount()).isEqualTo(2);
        assertThat(patientAccount.getNoshowCount()).isEqualTo(4);
        assertThat(patientAccount.getNoshowUnlockCount()).isEqualTo(1);
        assertThat(patientAccount.isLocked()).isFalse();
        verifyNoInteractions(accountRepository);
        verify(bookingRepository, never()).save(any(Booking.class));
    }

    // Dựng tài khoản từng vắng hai lần liên tiếp nhưng vẫn giữ lịch sử và trạng thái mở.
    private Account patientAccount() {
        return Account.builder().accountId("patient-account").consecutiveNoshowCount(2)
                .noshowCount(4).noshowUnlockCount(1).locked(false).build();
    }

    // Cùng một hồ sơ dùng cho lịch đặt trước và walk-in để kiểm tra account liên kết.
    private PatientProfile profile(Account account) {
        Patient patient = Patient.builder().patientId("patient-1").fullName("Bệnh nhân A").build();
        return PatientProfile.builder().patientProfileId("profile-1").patient(patient).account(account).build();
    }

    // Slot hợp lệ trong ngày để luồng check-in đi qua nhánh chuyển trạng thái.
    private DoctorSchedule slot() {
        return DoctorSchedule.builder().doctorScheduleId("slot-1").workDate(LocalDate.now())
                .doctor(Staff.builder().staffId("doctor-1").fullName("Bác sĩ A").build())
                .service(DentalService.builder().serviceId(1).serviceName("Khám răng").build())
                .maxSlots(2).currentSlots(0).active(true).build();
    }

    // Lịch BOOKED thuộc hồ sơ bệnh nhân trước khi lễ tân xác nhận đã có mặt.
    private Booking bookedVisit(PatientProfile profile, DoctorSchedule slot) {
        return Booking.builder().bookingId("booking-1").bookingCode("AND-001")
                .bookingStatus(1).patientProfile(profile).doctorSchedule(slot).build();
    }

    // Thiết lập đúng các bước đọc dữ liệu của check-in mới, không dùng cho nhánh replay.
    private void stubNewCheckIn(Booking booking, DoctorSchedule slot) {
        when(bookingRepository.findByIdWithLock("booking-1")).thenReturn(Optional.of(booking));
        when(idempotencyService.begin("receptionist-1", "CHECK_IN", "key-1", "bookingId=booking-1"))
                .thenReturn(new IdempotencyService.IdempotencyDecision(null, false));
        when(accountRepository.findById("receptionist-1"))
                .thenReturn(Optional.of(Account.builder().accountId("receptionist-1").build()));
        when(doctorScheduleRepository.findByIdWithLock("slot-1")).thenReturn(Optional.of(slot));
        when(accountRepository.findByStaff_StaffId("doctor-1")).thenReturn(Optional.empty());
    }
}
