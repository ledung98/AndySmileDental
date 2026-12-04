package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.dto.request.prescription.PrescriptionRequest;
import com.andysmiledental.api.entity.*;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PrescriptionServiceImplTest {
    @Mock BookingRepository bookingRepository;
    @Mock MedicalRecordRepository medicalRecordRepository;
    @Mock PrescriptionRepository prescriptionRepository;
    @Mock PrescriptionItemRepository prescriptionItemRepository;
    @Mock PrescriptionPdfBuilder pdfBuilder;
    @InjectMocks PrescriptionServiceImpl service;

    private Booking booking;
    private MedicalRecord record;

    @BeforeEach
    void fixture() {
        Staff doctor = Staff.builder().staffId("doctor-1").fullName("Bác sĩ An").build();
        DoctorSchedule schedule = DoctorSchedule.builder().doctor(doctor).build();
        PatientProfile profile = PatientProfile.builder().account(Account.builder().accountId("account-1").build()).build();
        booking = Booking.builder().bookingId("booking-1").bookingCode("AND-20261204-0001")
                .doctorSchedule(schedule).patientProfile(profile).bookingStatus(3).build();
        record = MedicalRecord.builder().initialDiagnosis("Ban đầu").finalDiagnosis("Cuối cùng").build();
    }

    // Tạo request một thuốc hợp lệ để kiểm các nhánh lưu.
    private PrescriptionRequest request(LocalDateTime token, String medicine) {
        return new PrescriptionRequest(token, "Uống sau ăn", List.of(
                new PrescriptionRequest.Item(medicine, "1 viên", true, false, false,
                        false, 5, "5 viên", null)));
    }

    // Dựng đơn đã lưu cùng token kiểm soát ghi đè.
    private Prescription existing() {
        Prescription prescription = Prescription.builder().prescriptionId("prescription-1")
                .booking(booking).doctor(booking.getDoctorSchedule().getDoctor())
                .patientProfile(booking.getPatientProfile()).diagnosis("Ban đầu")
                .createdAt(LocalDateTime.of(2026, 12, 4, 10, 0))
                .updatedAt(LocalDateTime.of(2026, 12, 4, 10, 1))
                .items(new ArrayList<>()).build();
        prescription.getItems().add(PrescriptionItem.builder().prescription(prescription)
                .medicineName("Thuốc cũ").dosage("1 viên").morning(true).build());
        return prescription;
    }

    // Mô phỏng JPA cấp mốc tạo cho đơn mới khi flush.
    private void saveReturnsEntity() {
        when(prescriptionRepository.saveAndFlush(any(Prescription.class))).thenAnswer(invocation -> {
            Prescription saved = invocation.getArgument(0);
            saved.prePersist();
            return saved;
        });
    }

    @Test
    void otherDoctorCannotSave() {
        when(bookingRepository.findByIdWithLock("booking-1")).thenReturn(Optional.of(booking));
        assertThatThrownBy(() -> service.save("booking-1", "doctor-2", request(null, "A")))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(prescriptionRepository);
    }

    @Test
    void doneBookingCannotSave() {
        booking.setBookingStatus(4);
        when(bookingRepository.findByIdWithLock("booking-1")).thenReturn(Optional.of(booking));
        assertThatThrownBy(() -> service.save("booking-1", "doctor-1", request(null, "A")))
                .isInstanceOf(BadRequestException.class)
                .hasMessage("Ca khám đã kết thúc, đơn thuốc chỉ được xem");
    }

    @Test
    void secondSaveReplacesItemsAndAdvancesToken() {
        Prescription previous = existing();
        when(bookingRepository.findByIdWithLock("booking-1")).thenReturn(Optional.of(booking));
        when(prescriptionRepository.findByBooking_BookingId("booking-1")).thenReturn(Optional.of(previous));
        when(medicalRecordRepository.findByBookingId("booking-1")).thenReturn(Optional.of(record));
        saveReturnsEntity();

        var result = service.save("booking-1", "doctor-1", request(previous.getUpdatedAt(), "Thuốc mới"));

        assertThat(previous.getItems()).hasSize(1);
        assertThat(previous.getItems().getFirst().getMedicineName()).isEqualTo("Thuốc mới");
        assertThat(result.items()).hasSize(1);
        assertThat(result.updatedAt()).isAfter(LocalDateTime.of(2026, 12, 4, 10, 1));
        verify(prescriptionRepository, times(1)).saveAndFlush(previous);
    }

    @Test
    void secondInitialSaveWithoutTokenConflicts() {
        Prescription previous = existing();
        when(bookingRepository.findByIdWithLock("booking-1")).thenReturn(Optional.of(booking));
        when(prescriptionRepository.findByBooking_BookingId("booking-1")).thenReturn(Optional.of(previous));

        assertThatThrownBy(() -> service.save("booking-1", "doctor-1", request(null, "Thuốc mới")))
                .isInstanceOf(ConflictException.class);

        assertThat(previous.getItems().getFirst().getMedicineName()).isEqualTo("Thuốc cũ");
        verify(prescriptionRepository, never()).saveAndFlush(any());
    }

    @Test
    void staleSaveKeepsOldItems() {
        Prescription previous = existing();
        when(bookingRepository.findByIdWithLock("booking-1")).thenReturn(Optional.of(booking));
        when(prescriptionRepository.findByBooking_BookingId("booking-1")).thenReturn(Optional.of(previous));
        assertThatThrownBy(() -> service.save("booking-1", "doctor-1",
                request(previous.getUpdatedAt().minusSeconds(1), "Thuốc mới")))
                .isInstanceOf(ConflictException.class);
        assertThat(previous.getItems().getFirst().getMedicineName()).isEqualTo("Thuốc cũ");
        verify(prescriptionRepository, never()).saveAndFlush(any());
    }

    @Test
    void staleDeleteKeepsPrescription() {
        Prescription previous = existing();
        when(bookingRepository.findByIdWithLock("booking-1")).thenReturn(Optional.of(booking));
        when(prescriptionRepository.findByBooking_BookingId("booking-1")).thenReturn(Optional.of(previous));
        assertThatThrownBy(() -> service.delete("booking-1", "doctor-1",
                previous.getUpdatedAt().minusSeconds(1))).isInstanceOf(ConflictException.class);
        verify(prescriptionRepository, never()).delete(any());
    }

    @Test
    void lockPrecedesReadingPrescription() {
        when(bookingRepository.findByIdWithLock("booking-1")).thenReturn(Optional.of(booking));
        when(prescriptionRepository.findByBooking_BookingId("booking-1")).thenReturn(Optional.empty());
        when(medicalRecordRepository.findByBookingId("booking-1")).thenReturn(Optional.of(record));
        saveReturnsEntity();
        service.save("booking-1", "doctor-1", request(null, "Thuốc"));
        InOrder order = inOrder(bookingRepository, prescriptionRepository);
        order.verify(bookingRepository).findByIdWithLock("booking-1");
        order.verify(prescriptionRepository).findByBooking_BookingId("booking-1");
    }

    @Test
    void diagnosisPrefersFinalAndFallsBackToInitial() {
        when(bookingRepository.findByIdWithLock("booking-1")).thenReturn(Optional.of(booking));
        when(prescriptionRepository.findByBooking_BookingId("booking-1")).thenReturn(Optional.empty());
        when(medicalRecordRepository.findByBookingId("booking-1")).thenReturn(Optional.of(record));
        saveReturnsEntity();
        assertThat(service.save("booking-1", "doctor-1", request(null, "A")).diagnosis())
                .isEqualTo("Cuối cùng");
        record.setFinalDiagnosis(" ");
        assertThat(service.save("booking-1", "doctor-1", request(null, "B")).diagnosis())
                .isEqualTo("Ban đầu");
        record.setInitialDiagnosis(" ");
        assertThatThrownBy(() -> service.save("booking-1", "doctor-1", request(null, "C")))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void rejectsMedicineWithoutTimeOfDay() {
        when(bookingRepository.findByIdWithLock("booking-1")).thenReturn(Optional.of(booking));
        PrescriptionRequest invalid = new PrescriptionRequest(null, null, List.of(
                new PrescriptionRequest.Item("Thuốc", "1 viên", false, false, false,
                        false, 5, null, null)));
        assertThatThrownBy(() -> service.save("booking-1", "doctor-1", invalid))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void patientCannotReadAnotherAccountsBooking() {
        when(bookingRepository.findById("booking-1")).thenReturn(Optional.of(booking));
        assertThatThrownBy(() -> service.getForPatient("booking-1", "account-2"))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(prescriptionRepository);
    }

    @Test
    void emptySuggestionSkipsRepositoryAndEscapesWildcards() {
        assertThat(service.medicineNames("  ")).isEmpty();
        verifyNoInteractions(prescriptionItemRepository);
        service.medicineNames(" A%_\\ ");
        verify(prescriptionItemRepository).findDistinctMedicineNames("A\\%\\_\\\\");
    }
}
