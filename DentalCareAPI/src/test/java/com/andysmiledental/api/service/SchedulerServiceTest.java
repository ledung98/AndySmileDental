package com.andysmiledental.api.service;

import com.andysmiledental.api.entity.*;
import com.andysmiledental.api.repository.*;
import com.andysmiledental.api.service.impl.shared.SchedulerServiceImpl;
import com.andysmiledental.api.service.interfaces.shared.INotificationService;
import com.andysmiledental.api.sse.BookingSsePublisher;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SchedulerServiceTest {

    @Mock BookingRepository bookingRepository;
    @Mock AccountRepository accountRepository;
    @Mock INotificationService notificationService;
    @Mock MedicalRecordRepository medicalRecordRepository;
    @Mock PaymentScheduleRepository paymentScheduleRepository;
    @Mock BookingStatusHistoryRepository bookingStatusHistoryRepository;
    @Mock BookingSsePublisher bookingSsePublisher;

    @InjectMocks
    SchedulerServiceImpl schedulerService;

    // Helper: tạo Account bệnh nhân thường (không phải Admin)
    private Account buildPatientAccount(String id, int consecutive) {
        Role patientRole = new Role();
        patientRole.setRoleId(3); // PATIENT

        Account acc = Account.builder()
                .accountId(id)
                .noshowCount(0)
                .consecutiveNoshowCount(consecutive)
                .noshowUnlockCount(0)
                .cancelCount(0)
                .locked(false)
                .active(true)
                .deleted(false)
                .build();
        acc.setRoles(new HashSet<>(Set.of(patientRole)));
        return acc;
    }

    // Helper: tạo Account Admin
    private Account buildAdminAccount(String id, int consecutive) {
        Role adminRole = new Role();
        adminRole.setRoleId(1); // ADMIN

        Account acc = Account.builder()
                .accountId(id)
                .noshowCount(0)
                .consecutiveNoshowCount(consecutive)
                .noshowUnlockCount(0)
                .cancelCount(0)
                .locked(false)
                .active(true)
                .deleted(false)
                .build();
        acc.setRoles(new HashSet<>(Set.of(adminRole)));
        return acc;
    }

    // Helper: bác sĩ phụ trách khung giờ, service dùng staffId để gửi tín hiệu SSE
    private Staff doctor() {
        return Staff.builder().staffId("doctor-1").build();
    }

    // Helper: service khóa lại từng booking trước khi đổi trạng thái; trả về đúng booking đó
    private void stubLock(Booking... bookings) {
        for (Booking b : bookings) {
            when(bookingRepository.findByIdWithLock(b.getBookingId())).thenReturn(Optional.of(b));
        }
    }

    // Helper: tạo Booking quá hạn BOOKED cho một account
    private Booking buildOverdueBooking(String bookingId, Account account) {
        Patient patient = new Patient();
        patient.setFullName("Nguyen Van A");

        PatientProfile profile = new PatientProfile();
        profile.setAccount(account);
        profile.setPatient(patient);

        DoctorSchedule schedule = new DoctorSchedule();
        schedule.setWorkDate(LocalDate.now().minusDays(1));
        schedule.setStartTime(LocalTime.of(9, 0));
        schedule.setDoctor(doctor());

        return Booking.builder()
                .bookingId(bookingId)
                .bookingCode("AND-TEST-001")
                .bookingStatus(1) // BOOKED
                .paymentStatus(0)
                .patientProfile(profile)
                .doctorSchedule(schedule)
                .build();
    }

    /* ═══════════════════════════════════════════════════
       A3 — markNoShowBookings
       ═══════════════════════════════════════════════════ */

    @Test
    @DisplayName("A3.1 — Booking quá hạn → chuyển NO_SHOW, tăng cả 2 counter")
    void markNoShow_overdueBooking_incrementsBothCounters() {
        Account account = buildPatientAccount("acc-001", 0);
        Booking booking = buildOverdueBooking("booking-001", account);

        when(bookingRepository.findOverdueConfirmedBookings(any())).thenReturn(List.of(booking));
        stubLock(booking);
        when(bookingRepository.save(any())).thenAnswer(i -> i.getArgument(0));
        when(accountRepository.save(any())).thenAnswer(i -> i.getArgument(0));

        schedulerService.markNoShowBookings();

        // Booking chuyển NO_SHOW (6)
        assertThat(booking.getBookingStatus()).isEqualTo(6);
        // Cả 2 counter đều tăng 1
        assertThat(account.getNoshowCount()).isEqualTo(1);
        assertThat(account.getConsecutiveNoshowCount()).isEqualTo(1);
        // Chưa đủ 3 lần liên tiếp, tài khoản không bị khoá
        assertThat(account.isLocked()).isFalse();

        verify(bookingRepository).save(booking);
        verify(accountRepository).save(account);
    }

    @Test
    @DisplayName("A3.2 — consecutive đạt 3 → lock account, gửi notification bị khóa")
    void markNoShow_consecutive3_locksAccount() {
        // consecutive đang là 2, lần này là lần thứ 3
        Account account = buildPatientAccount("acc-002", 2);
        Booking booking = buildOverdueBooking("booking-002", account);

        when(bookingRepository.findOverdueConfirmedBookings(any())).thenReturn(List.of(booking));
        stubLock(booking);
        when(bookingRepository.save(any())).thenAnswer(i -> i.getArgument(0));
        when(accountRepository.save(any())).thenAnswer(i -> i.getArgument(0));
        // Không phải Admin duy nhất
        when(accountRepository.countActiveAdminAccounts()).thenReturn(2L);

        schedulerService.markNoShowBookings();

        // Tài khoản phải bị khoá
        assertThat(account.isLocked()).isTrue();
        assertThat(account.getConsecutiveNoshowCount()).isEqualTo(3);
        // Notification phải là thông báo bị khoá (chứa từ "khóa")
        verify(notificationService).createNotification(
                eq("acc-002"),
                contains("kh"),
                any(),
                anyInt(),
                any()
        );
    }

    @Test
    @DisplayName("A3.3 — consecutive đạt 3 nhưng là Admin duy nhất → không lock")
    void markNoShow_consecutive3_onlyAdmin_doesNotLock() {
        // Admin với consecutive = 2, lần này sẽ là 3
        Account adminAccount = buildAdminAccount("acc-admin-001", 2);
        Booking booking = buildOverdueBooking("booking-003", adminAccount);

        when(bookingRepository.findOverdueConfirmedBookings(any())).thenReturn(List.of(booking));
        stubLock(booking);
        when(bookingRepository.save(any())).thenAnswer(i -> i.getArgument(0));
        when(accountRepository.save(any())).thenAnswer(i -> i.getArgument(0));
        // Chỉ còn 1 Admin active — đây chính là tài khoản đó
        when(accountRepository.countActiveAdminAccounts()).thenReturn(1L);

        schedulerService.markNoShowBookings();

        // Tài khoản Admin phải không bị khoá
        assertThat(adminAccount.isLocked()).isFalse();
        // Counter vẫn tăng bình thường
        assertThat(adminAccount.getConsecutiveNoshowCount()).isEqualTo(3);
    }

    @Test
    @DisplayName("A3.4 — Booking walk-in (account = null) → chuyển NO_SHOW nhưng không tăng counter")
    void markNoShow_walkIn_noCounterUpdate() {
        // Walk-in: profile không có account
        Patient patient = new Patient();
        patient.setFullName("Khach Vang Lai");

        PatientProfile profileNoAccount = new PatientProfile();
        profileNoAccount.setAccount(null);
        profileNoAccount.setPatient(patient);

        DoctorSchedule schedule = new DoctorSchedule();
        schedule.setWorkDate(LocalDate.now().minusDays(1));
        schedule.setStartTime(LocalTime.of(10, 0));
        schedule.setDoctor(doctor());

        Booking walkInBooking = Booking.builder()
                .bookingId("booking-walkin")
                .bookingCode("AND-WALKIN-001")
                .bookingStatus(1)
                .paymentStatus(0)
                .patientProfile(profileNoAccount)
                .doctorSchedule(schedule)
                .build();

        when(bookingRepository.findOverdueConfirmedBookings(any())).thenReturn(List.of(walkInBooking));
        stubLock(walkInBooking);
        when(bookingRepository.save(any())).thenAnswer(i -> i.getArgument(0));

        schedulerService.markNoShowBookings();

        // Booking vẫn phải chuyển NO_SHOW
        assertThat(walkInBooking.getBookingStatus()).isEqualTo(6);
        // Không gọi accountRepository vì không có account
        verify(accountRepository, never()).save(any());
        verify(notificationService, never()).createNotification(any(), any(), any(), anyInt(), any());
    }

    @Test
    @DisplayName("A3.5 — Một booking lỗi → job tiếp tục xử lý booking còn lại")
    void markNoShow_oneBookingThrows_jobContinues() {
        // Booking 1: account hợp lệ
        Account account = buildPatientAccount("acc-ok", 0);
        Booking goodBooking = buildOverdueBooking("booking-ok", account);

        // Booking 2: account = null nhưng patient = null → sẽ throw NullPointerException khi getFullName()
        PatientProfile brokenProfile = new PatientProfile();
        brokenProfile.setAccount(new Account()); // account có nhưng patient null
        brokenProfile.setPatient(null);

        DoctorSchedule schedule = new DoctorSchedule();
        schedule.setWorkDate(LocalDate.now().minusDays(1));
        schedule.setStartTime(LocalTime.of(8, 0));
        schedule.setDoctor(doctor());

        Booking badBooking = Booking.builder()
                .bookingId("booking-bad")
                .bookingCode("AND-BAD-001")
                .bookingStatus(1)
                .paymentStatus(0)
                .patientProfile(brokenProfile)
                .doctorSchedule(schedule)
                .build();

        when(bookingRepository.findOverdueConfirmedBookings(any()))
                .thenReturn(List.of(badBooking, goodBooking));
        stubLock(badBooking, goodBooking);
        when(bookingRepository.save(any())).thenAnswer(i -> i.getArgument(0));
        when(accountRepository.save(any())).thenAnswer(i -> i.getArgument(0));

        // Job phải không throw, chạy đến hết
        schedulerService.markNoShowBookings();

        // goodBooking phải được xử lý dù badBooking lỗi
        assertThat(goodBooking.getBookingStatus()).isEqualTo(6);
        assertThat(account.getNoshowCount()).isEqualTo(1);
    }
}
