package com.andysmiledental.api.service.impl.admin;

import com.andysmiledental.api.dto.request.admin.MergePatientRequest;
import com.andysmiledental.api.entity.Patient;
import com.andysmiledental.api.entity.PatientProfile;
import com.andysmiledental.api.repository.BookingRepository;
import com.andysmiledental.api.repository.MedicalRecordRepository;
import com.andysmiledental.api.repository.PatientProfileRepository;
import com.andysmiledental.api.repository.PatientRepository;
import com.andysmiledental.api.repository.PrescriptionRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;
import java.util.Optional;

import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminPatientPrescriptionMergeTest {
    @Mock PatientRepository patientRepository;
    @Mock PatientProfileRepository patientProfileRepository;
    @Mock BookingRepository bookingRepository;
    @Mock MedicalRecordRepository medicalRecordRepository;
    @Mock PrescriptionRepository prescriptionRepository;
    @InjectMocks AdminPatientServiceImpl service;

    @Test
    void reassignsPrescriptionBeforeDeletingSecondaryProfile() {
        Patient primary = Patient.builder().patientId("primary").build();
        Patient secondary = Patient.builder().patientId("secondary").build();
        PatientProfile target = PatientProfile.builder().patient(primary).build();
        PatientProfile source = PatientProfile.builder().patient(secondary).build();
        MergePatientRequest request = new MergePatientRequest();
        ReflectionTestUtils.setField(request, "primaryPatientId", "primary");
        ReflectionTestUtils.setField(request, "secondaryPatientId", "secondary");
        when(patientRepository.findById("primary")).thenReturn(Optional.of(primary));
        when(patientRepository.findById("secondary")).thenReturn(Optional.of(secondary));
        when(patientProfileRepository.findByPatient(primary)).thenReturn(List.of(target));
        when(patientProfileRepository.findByPatient(secondary)).thenReturn(List.of(source));

        service.mergePatients(request);

        InOrder order = inOrder(bookingRepository, medicalRecordRepository,
                prescriptionRepository, patientProfileRepository);
        order.verify(bookingRepository).reassignBookings(target, source);
        order.verify(medicalRecordRepository).reassignMedicalRecords(target, source);
        order.verify(prescriptionRepository).reassignPrescriptions(target, source);
        order.verify(patientProfileRepository).deleteAllByPatient(secondary);
    }
}
