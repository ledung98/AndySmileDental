// FILE LƯU TẠM (file 16). Đích: DentalCareAPI/src/test/java/com/andysmiledental/api/service/impl/admin/AdminPatientAndBookingTest.java
// Phạm vi: AdminPatientServiceImpl (khóa và mở khóa tài khoản, không merge chính nó, giải phóng SĐT) và AdminBookingServiceImpl (cancelBooking trạng thái, booking không tồn tại).
// Chưa biên dịch, chưa chạy. Lưu ý: test mergePatients chỉ kiểm nhánh từ chối đầu tiên.
package com.andysmiledental.api.service.impl.admin;

import com.andysmiledental.api.dto.request.admin.CancelBookingByAdminRequest;
import com.andysmiledental.api.dto.request.admin.MergePatientRequest;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.Patient;
import com.andysmiledental.api.entity.PatientProfile;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.*;
import com.andysmiledental.api.sse.BookingSsePublisher;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class AdminPatientAndBookingTest {

    // ── Dùng cho AdminPatientServiceImpl ──
    @Mock PatientRepository patientRepository;
    @Mock PatientProfileRepository patientProfileRepository;
    @Mock AccountRepository accountRepository;
    @Mock MedicalRecordRepository medicalRecordRepository;
    @Mock PrescriptionRepository prescriptionRepository;

    @InjectMocks
    AdminPatientServiceImpl patientService;

    // ── Dùng cho AdminBookingServiceImpl ──
    @Mock BookingRepository bookingRepository;
    @Mock BookingStatusHistoryRepository bookingStatusHistoryRepository;
    @Mock DoctorScheduleRepository doctorScheduleRepository;
    @Mock BookingSsePublisher bookingSsePublisher;

    @InjectMocks
    AdminBookingServiceImpl bookingService;

    private static final String PATIENT = "patient-001";

    private Account lockedState(boolean locked) {
        Account a = mock(Account.class);
        when(a.isLocked()).thenReturn(locked);
        return a;
    }

    // Luồng thật: patientRepository.findById -> patientProfileRepository.findByPatient -> profile.getAccount()
    private void stubPatientAccount(Account account) {
        Patient patient = mock(Patient.class);
        when(patient.isDeleted()).thenReturn(false);
        when(patientRepository.findById(PATIENT)).thenReturn(Optional.of(patient));
        PatientProfile profile = mock(PatientProfile.class);
        when(profile.getAccount()).thenReturn(account);
        when(patientProfileRepository.findByPatient(patient)).thenReturn(java.util.List.of(profile));
    }

    /* ── AdminPatientServiceImpl ── */

    @Test
    void lockAccount_alreadyLocked_rejected() {
        // findAccountByPatientOrThrow được gọi qua patientRepository và profile; stub tối thiểu theo luồng chính
        stubPatientAccount(lockedState(true));

        assertThatThrownBy(() -> patientService.lockAccount(PATIENT))
                .isInstanceOf(BadRequestException.class);
        verify(accountRepository, never()).save(any());
    }

    @Test
    void unlockAccount_notLocked_rejected() {
        stubPatientAccount(lockedState(false));

        assertThatThrownBy(() -> patientService.unlockAccount(PATIENT))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void mergePatients_samePatientId_rejected() {
        MergePatientRequest req = new MergePatientRequest();
        ReflectionTestUtils.setField(req, "primaryPatientId", PATIENT);
        ReflectionTestUtils.setField(req, "secondaryPatientId", PATIENT);

        assertThatThrownBy(() -> patientService.mergePatients(req))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void getPatientById_missing_notFound() {
        when(patientRepository.findById("patient-404")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> patientService.getPatientById("patient-404"))
                .isInstanceOf(NotFoundException.class);
    }

    /* ── AdminBookingServiceImpl ── */

    @Test
    void adminCancel_bookingMissing_notFound() {
        when(bookingRepository.findByIdWithLock("booking-404")).thenReturn(Optional.empty());
        CancelBookingByAdminRequest req = new CancelBookingByAdminRequest();

        assertThatThrownBy(() -> bookingService.cancelBooking("booking-404", req, "admin-1"))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void adminCancel_completedBooking_rejected() {
        Booking b = mock(Booking.class);
        when(b.getBookingStatus()).thenReturn(4);
        when(bookingRepository.findByIdWithLock("booking-001")).thenReturn(Optional.of(b));
        CancelBookingByAdminRequest req = new CancelBookingByAdminRequest();

        assertThatThrownBy(() -> bookingService.cancelBooking("booking-001", req, "admin-1"))
                .isInstanceOf(BadRequestException.class);
        verify(bookingStatusHistoryRepository, never()).save(any());
    }

    @Test
    void adminCancel_noShowBooking_rejected() {
        Booking b = mock(Booking.class);
        when(b.getBookingStatus()).thenReturn(6);
        when(bookingRepository.findByIdWithLock("booking-001")).thenReturn(Optional.of(b));
        CancelBookingByAdminRequest req = new CancelBookingByAdminRequest();

        assertThatThrownBy(() -> bookingService.cancelBooking("booking-001", req, "admin-1"))
                .isInstanceOf(BadRequestException.class);
    }
}
