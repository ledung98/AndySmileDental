package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.dto.response.doctor.MedicalRecordResponse;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.MedicalRecord;
import com.andysmiledental.api.entity.Patient;
import com.andysmiledental.api.entity.PatientProfile;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.repository.MedicalRecordRepository;
import com.andysmiledental.api.repository.RecordEntryRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

/**
 * Kiểm tra lịch sử khám của bệnh nhân (US-24 AC1).
 * Bệnh nhân khám 3 lần thì lịch sử trả đủ 3 phiếu khám, mỗi phiếu gắn đúng lượt khám.
 */
@ExtendWith(MockitoExtension.class)
class PatientMedicalHistoryTest {

    @Mock MedicalRecordRepository medicalRecordRepository;
    @Mock RecordEntryRepository recordEntryRepository;
    @InjectMocks MedicalRecordServiceImpl service;

    @Test
    void historyReturnsAllThreeVisitsWithTheirRecords() {
        Patient patient = Patient.builder().patientId("p-1").fullName("Bệnh nhân A").build();
        PatientProfile profile = PatientProfile.builder().patientProfileId("pp-1").patient(patient).build();
        Staff doctor = Staff.builder().staffId("doctor-1").fullName("BS A").build();

        List<MedicalRecord> records = List.of("bk-1", "bk-2", "bk-3").stream()
                .map(bookingId -> MedicalRecord.builder()
                        .medicalRecordId("mr-" + bookingId)
                        .booking(Booking.builder().bookingId(bookingId).bookingCode("AND-" + bookingId).build())
                        .patientProfile(profile)
                        .doctor(doctor)
                        .build())
                .toList();
        when(medicalRecordRepository.findAllByPatientId("p-1")).thenReturn(records);

        List<MedicalRecordResponse> history = service.getPatientMedicalHistory("p-1");

        assertThat(history).hasSize(3);
        assertThat(history).extracting(MedicalRecordResponse::getBookingId)
                .containsExactly("bk-1", "bk-2", "bk-3");
        assertThat(history).allSatisfy(h -> assertThat(h.getMedicalRecordId()).isNotBlank());
    }
}
