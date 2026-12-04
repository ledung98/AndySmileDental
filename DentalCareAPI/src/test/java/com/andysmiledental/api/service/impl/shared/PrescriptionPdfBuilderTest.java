package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.entity.*;
import com.andysmiledental.api.repository.SystemConfigRepository;
import com.lowagie.text.PageSize;
import com.lowagie.text.pdf.PdfReader;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class PrescriptionPdfBuilderTest {
    @Test
    void padsOnlySingleDigitQuantity() {
        assertThat(PrescriptionPdfBuilder.padQuantity("1 chai")).isEqualTo("01 chai");
        assertThat(PrescriptionPdfBuilder.padQuantity("15 viên")).isEqualTo("15 viên");
        assertThat(PrescriptionPdfBuilder.padQuantity("chai")).isEqualTo("chai");
    }

    @Test
    void generatesA5Pdf() throws Exception {
        SystemConfigRepository configs = mock(SystemConfigRepository.class);
        when(configs.findById(anyString())).thenReturn(Optional.empty());
        PrescriptionPdfBuilder builder = new PrescriptionPdfBuilder(configs);
        Patient patient = Patient.builder().patientCode("BN-001").fullName("Nguyễn Văn A")
                .dateOfBirth(LocalDate.of(1990, 5, 15)).gender(0).phoneNumber("0900000000").build();
        PatientProfile profile = PatientProfile.builder().patient(patient).build();
        Staff doctor = Staff.builder().fullName("Trần An").build();
        Booking booking = Booking.builder().bookingCode("AND-20261204-0001").build();
        Prescription prescription = Prescription.builder().booking(booking).doctor(doctor)
                .patientProfile(profile).diagnosis("Viêm răng")
                .createdAt(LocalDateTime.of(2026, 12, 4, 9, 0)).advice("Nghỉ ngơi").build();
        PrescriptionItem item = PrescriptionItem.builder().prescription(prescription)
                .medicineName("Paracetamol").dosage("1 viên").morning(true).evening(true)
                .days(5).quantity("5 viên").build();
        prescription.setItems(List.of(item));

        byte[] pdf = builder.build(prescription);

        assertThat(pdf.length).isGreaterThan(100);
        assertThat(new String(pdf, 0, 4, StandardCharsets.US_ASCII)).isEqualTo("%PDF");
        PdfReader reader = new PdfReader(pdf);
        try {
            assertThat(reader.getPageSize(1).getWidth()).isEqualTo(PageSize.A5.getWidth());
            assertThat(reader.getPageSize(1).getHeight()).isEqualTo(PageSize.A5.getHeight());
        } finally {
            reader.close();
        }
    }
}
