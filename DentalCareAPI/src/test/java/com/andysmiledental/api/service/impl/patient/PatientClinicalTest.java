// FILE LƯU TẠM (file 20). Đích: DentalCareAPI/src/test/java/com/andysmiledental/api/service/impl/patient/PatientClinicalTest.java
// Phạm vi: PatientMedicalRecordServiceImpl (booking không tồn tại, phiếu khám chưa tạo, phiếu khám không tồn tại khi kiểm quyền)
// và PatientTreatmentPlanServiceImpl.getPlanDetail (plan không tồn tại).
// Chưa kiểm nhánh "plan của người khác": cần đọc quy tắc sở hữu trong getPlanDetail trước khi viết.
// Chưa biên dịch, chưa chạy.
package com.andysmiledental.api.service.impl.patient;

import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.PatientProfile;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class PatientClinicalTest {

    // ── PatientMedicalRecordServiceImpl ──
    @Mock BookingRepository bookingRepository;
    @Mock MedicalRecordRepository medicalRecordRepository;
    @Mock RecordEntryRepository recordEntryRepository;
    @Mock RecordEntrySingleRepository recordEntrySingleRepository;
    @Mock RecordEntryBracesRepository recordEntryBracesRepository;
    @Mock RecordEntryImplantRepository recordEntryImplantRepository;

    @InjectMocks
    PatientMedicalRecordServiceImpl recordService;

    // ── PatientTreatmentPlanServiceImpl ──
    @Mock PatientProfileRepository patientProfileRepository;
    @Mock TreatmentPlanRepository treatmentPlanRepository;
    @Mock TreatmentSessionRepository treatmentSessionRepository;
    @Mock PaymentScheduleRepository paymentScheduleRepository;

    @InjectMocks
    PatientTreatmentPlanServiceImpl planService;

    @Test
    void getMedicalRecordByBookingId_bookingMissing_notFound() {
        when(bookingRepository.findById("booking-404")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> recordService.getMedicalRecordByBookingId("booking-404", "acc-1"))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void getMedicalRecordByBookingId_recordNotCreated_notFound() {
        Account owner = new Account();
        owner.setAccountId("acc-1");
        PatientProfile profile = new PatientProfile();
        profile.setAccount(owner);
        Booking booking = Booking.builder()
                .bookingId("booking-001")
                .bookingStatus(4)
                .patientProfile(profile)
                .build();
        when(bookingRepository.findById("booking-001")).thenReturn(Optional.of(booking));
        when(medicalRecordRepository.findByBookingId("booking-001")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> recordService.getMedicalRecordByBookingId("booking-001", "acc-1"))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void validateMedicalRecordAccess_recordMissing_notFound() {
        when(medicalRecordRepository.findById("mr-404")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> recordService.validateMedicalRecordAccess("mr-404", "acc-1"))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void getPlanDetail_planMissing_notFound() {
        when(treatmentPlanRepository.findByIdWithDetails("plan-404")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> planService.getPlanDetail("plan-404", "acc-1"))
                .isInstanceOf(NotFoundException.class);
    }
}
