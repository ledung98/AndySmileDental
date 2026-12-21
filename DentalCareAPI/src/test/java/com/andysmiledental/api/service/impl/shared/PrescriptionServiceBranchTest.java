package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.dto.request.prescription.PrescriptionRequest;
import com.andysmiledental.api.dto.response.prescription.PrescriptionResponse;
import com.andysmiledental.api.dto.response.prescription.RecentPrescriptionResponse;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.DentalService;
import com.andysmiledental.api.entity.DoctorSchedule;
import com.andysmiledental.api.entity.MedicalRecord;
import com.andysmiledental.api.entity.PatientProfile;
import com.andysmiledental.api.entity.Prescription;
import com.andysmiledental.api.entity.PrescriptionItem;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.BookingRepository;
import com.andysmiledental.api.repository.MedicalRecordRepository;
import com.andysmiledental.api.repository.PrescriptionItemRepository;
import com.andysmiledental.api.repository.PrescriptionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Bao phu cac nhanh con lai cua PrescriptionServiceImpl: quyen doc theo vai tro,
 * kiem tra tung gioi han nhap, token cap nhat, xoa, goi y thuoc va PDF.
 * Cac ca luong chinh nam trong PrescriptionServiceImplTest.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class PrescriptionServiceBranchTest {

    @Mock BookingRepository bookingRepository;
    @Mock MedicalRecordRepository medicalRecordRepository;
    @Mock PrescriptionRepository prescriptionRepository;
    @Mock PrescriptionItemRepository prescriptionItemRepository;
    @Mock PrescriptionPdfBuilder pdfBuilder;

    @InjectMocks
    PrescriptionServiceImpl service;

    private static final String BOOKING_ID = "booking-1";
    private static final String DOCTOR = "doctor-1";
    private static final String PATIENT_ACCOUNT = "account-1";

    private Booking booking;
    private MedicalRecord record;

    @BeforeEach
    void setUp() {
        Staff doctor = Staff.builder().staffId(DOCTOR).fullName("Bac si An").build();
        DoctorSchedule schedule = DoctorSchedule.builder().doctor(doctor).build();
        PatientProfile profile = PatientProfile.builder()
                .account(Account.builder().accountId(PATIENT_ACCOUNT).build()).build();
        booking = Booking.builder().bookingId(BOOKING_ID).bookingCode("AND-20261204-0001")
                .doctorSchedule(schedule).patientProfile(profile).bookingStatus(3).build();
        record = MedicalRecord.builder().initialDiagnosis("Ban dau").finalDiagnosis("Cuoi cung").build();
        lenient().when(bookingRepository.findByIdWithLock(BOOKING_ID)).thenReturn(Optional.of(booking));
        lenient().when(bookingRepository.findById(BOOKING_ID)).thenReturn(Optional.of(booking));
        lenient().when(medicalRecordRepository.findByBookingId(BOOKING_ID)).thenReturn(Optional.of(record));
    }

    private PrescriptionRequest.Item item(String medicine, String dosage, Integer days, String quantity, String note) {
        return new PrescriptionRequest.Item(medicine, dosage, true, false, false, false, days, quantity, note);
    }

    private PrescriptionRequest validRequest(LocalDateTime token) {
        return new PrescriptionRequest(token, "Uong sau an",
                List.of(item("Paracetamol", "1 vien", 5, "10 vien", "Sang")));
    }

    private Prescription existingPrescription(LocalDateTime updatedAt) {
        PrescriptionItem old = PrescriptionItem.builder().medicineName("Cu").dosage("1").morning(true).sortOrder(0).build();
        Prescription p = Prescription.builder().prescriptionId("rx-1").booking(booking)
                .doctor(booking.getDoctorSchedule().getDoctor()).patientProfile(booking.getPatientProfile())
                .diagnosis("Ban dau").updatedAt(updatedAt).createdAt(updatedAt)
                .items(new ArrayList<>(List.of(old))).build();
        old.setPrescription(p);
        return p;
    }

    // ---------- getForDoctor ----------

    @Test
    void getForDoctor_bookingNotFound_notFound() {
        when(bookingRepository.findById("missing")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getForDoctor("missing", DOCTOR))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void getForDoctor_otherDoctor_denied() {
        assertThatThrownBy(() -> service.getForDoctor(BOOKING_ID, "doctor-9"))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void getForDoctor_ownerWithoutPrescription_returnsNull() {
        when(prescriptionRepository.findByBooking_BookingId(BOOKING_ID)).thenReturn(Optional.empty());

        assertThat(service.getForDoctor(BOOKING_ID, DOCTOR)).isNull();
    }

    @Test
    void getForDoctor_owner_returnsPrescription() {
        when(prescriptionRepository.findByBooking_BookingId(BOOKING_ID))
                .thenReturn(Optional.of(existingPrescription(LocalDateTime.now())));

        PrescriptionResponse resp = service.getForDoctor(BOOKING_ID, DOCTOR);

        assertThat(resp.prescriptionId()).isEqualTo("rx-1");
        assertThat(resp.bookingCode()).isEqualTo("AND-20261204-0001");
        assertThat(resp.items()).hasSize(1);
    }

    // ---------- getForReceptionist ----------

    @Test
    void getForReceptionist_bookingNotFound_notFound() {
        when(bookingRepository.findById("missing")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getForReceptionist("missing"))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void getForReceptionist_withoutPrescription_returnsNull() {
        when(prescriptionRepository.findByBooking_BookingId(BOOKING_ID)).thenReturn(Optional.empty());

        assertThat(service.getForReceptionist(BOOKING_ID)).isNull();
    }

    // ---------- getForPatient ----------

    @Test
    void getForPatient_owner_returnsPrescription() {
        when(prescriptionRepository.findByBooking_BookingId(BOOKING_ID))
                .thenReturn(Optional.of(existingPrescription(LocalDateTime.now())));

        PrescriptionResponse resp = service.getForPatient(BOOKING_ID, PATIENT_ACCOUNT);

        assertThat(resp.diagnosis()).isEqualTo("Ban dau");
    }

    @Test
    void getForPatient_profileWithoutAccount_denied() {
        booking.setPatientProfile(PatientProfile.builder().build());

        assertThatThrownBy(() -> service.getForPatient(BOOKING_ID, PATIENT_ACCOUNT))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void getForPatient_nullAccountId_denied() {
        assertThatThrownBy(() -> service.getForPatient(BOOKING_ID, null))
                .isInstanceOf(AccessDeniedException.class);
    }

    // ---------- pdf ----------

    @Test
    void pdfForReceptionist_withoutPrescription_notFound() {
        when(prescriptionRepository.findByBooking_BookingId(BOOKING_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.pdfForReceptionist(BOOKING_ID))
                .isInstanceOf(NotFoundException.class)
                .hasMessageContaining("chưa có đơn thuốc");
    }

    @Test
    void pdfForReceptionist_withPrescription_buildsPdf() {
        Prescription p = existingPrescription(LocalDateTime.now());
        byte[] pdf = new byte[]{1, 2, 3};
        when(prescriptionRepository.findByBooking_BookingId(BOOKING_ID)).thenReturn(Optional.of(p));
        when(pdfBuilder.build(p)).thenReturn(pdf);

        assertThat(service.pdfForReceptionist(BOOKING_ID)).isEqualTo(pdf);
    }

    @Test
    void pdfForPatient_otherAccount_denied() {
        assertThatThrownBy(() -> service.pdfForPatient(BOOKING_ID, "account-9"))
                .isInstanceOf(AccessDeniedException.class);
        verify(pdfBuilder, never()).build(any());
    }

    @Test
    void pdfForPatient_owner_buildsPdf() {
        Prescription p = existingPrescription(LocalDateTime.now());
        byte[] pdf = new byte[]{9};
        when(prescriptionRepository.findByBooking_BookingId(BOOKING_ID)).thenReturn(Optional.of(p));
        when(pdfBuilder.build(p)).thenReturn(pdf);

        assertThat(service.pdfForPatient(BOOKING_ID, PATIENT_ACCOUNT)).isEqualTo(pdf);
    }

    // ---------- recent ----------

    @Test
    void recent_mapsServiceNameAndNullWhenNoSchedule() {
        Staff doctor = booking.getDoctorSchedule().getDoctor();
        Booking withSchedule = Booking.builder().bookingId("b-1").bookingCode("C-1")
                .doctorSchedule(DoctorSchedule.builder().doctor(doctor)
                        .service(DentalService.builder().serviceName("Nhổ răng").build()).build()).build();
        Booking withoutSchedule = Booking.builder().bookingId("b-2").bookingCode("C-2").build();
        LocalDateTime at = LocalDateTime.now();

        Prescription p1 = Prescription.builder().prescriptionId("rx-1").booking(withSchedule)
                .doctor(doctor).diagnosis("Sau nho").createdAt(at).updatedAt(at)
                .items(new ArrayList<>(List.of(PrescriptionItem.builder().medicineName("Ibuprofen")
                        .dosage("1").morning(true).sortOrder(0).build()))).build();
        Prescription p2 = Prescription.builder().prescriptionId("rx-2").booking(withoutSchedule)
                .doctor(doctor).diagnosis("Kham").createdAt(at).updatedAt(at)
                .items(new ArrayList<>()).build();
        when(prescriptionRepository.findTop5ByDoctor_StaffIdOrderByUpdatedAtDesc(DOCTOR))
                .thenReturn(List.of(p1, p2));

        List<RecentPrescriptionResponse> result = service.recent(DOCTOR);

        assertThat(result).hasSize(2);
        assertThat(result.get(0).serviceName()).isEqualTo("Nhổ răng");
        assertThat(result.get(0).items()).hasSize(1);
        assertThat(result.get(1).serviceName()).isNull();
        assertThat(result.get(1).prescribedAt()).isEqualTo(at);
    }

    // ---------- delete ----------

    @Test
    void delete_bookingNotFound_notFound() {
        when(bookingRepository.findByIdWithLock("missing")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.delete("missing", DOCTOR, null))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void delete_otherDoctor_deniedAndKeepsPrescription() {
        assertThatThrownBy(() -> service.delete(BOOKING_ID, "doctor-9", null))
                .isInstanceOf(AccessDeniedException.class);
        verify(prescriptionRepository, never()).delete(any());
    }

    @Test
    void delete_bookingNotEditable_rejected() {
        booking.setBookingStatus(5);

        assertThatThrownBy(() -> service.delete(BOOKING_ID, DOCTOR, null))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void delete_noPrescription_nothingToDelete() {
        when(prescriptionRepository.findByBooking_BookingId(BOOKING_ID)).thenReturn(Optional.empty());

        service.delete(BOOKING_ID, DOCTOR, null);

        verify(prescriptionRepository, never()).delete(any());
    }

    @Test
    void delete_matchingToken_deletesPrescription() {
        LocalDateTime token = LocalDateTime.now();
        Prescription p = existingPrescription(token);
        when(prescriptionRepository.findByBooking_BookingId(BOOKING_ID)).thenReturn(Optional.of(p));

        service.delete(BOOKING_ID, DOCTOR, token);

        verify(prescriptionRepository).delete(p);
    }

    // ---------- save: quyền và trạng thái ----------

    @Test
    void save_bookingNotFound_notFound() {
        when(bookingRepository.findByIdWithLock("missing")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.save("missing", DOCTOR, validRequest(null)))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void save_bookingStatusNull_rejected() {
        booking.setBookingStatus(null);

        assertThatThrownBy(() -> service.save(BOOKING_ID, DOCTOR, validRequest(null)))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("chỉ được xem");
    }

    @Test
    void save_requestNull_rejected() {
        assertThatThrownBy(() -> service.save(BOOKING_ID, DOCTOR, null))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Cần nhập thông tin");
    }

    // ---------- save: giới hạn nhập ----------

    @Test
    void save_itemsNull_rejected() {
        PrescriptionRequest req = new PrescriptionRequest(null, null, null);

        assertThatThrownBy(() -> service.save(BOOKING_ID, DOCTOR, req))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("từ 1 đến 30");
    }

    @Test
    void save_moreThan30Items_rejected() {
        List<PrescriptionRequest.Item> items = new ArrayList<>();
        for (int i = 0; i < 31; i++) items.add(item("Thuoc " + i, "1", 1, null, null));
        PrescriptionRequest req = new PrescriptionRequest(null, null, items);

        assertThatThrownBy(() -> service.save(BOOKING_ID, DOCTOR, req))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("từ 1 đến 30");
    }

    @Test
    void save_adviceTooLong_rejected() {
        PrescriptionRequest req = new PrescriptionRequest(null, "a".repeat(2001),
                List.of(item("Paracetamol", "1", 1, null, null)));

        assertThatThrownBy(() -> service.save(BOOKING_ID, DOCTOR, req))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Lời dặn");
    }

    @Test
    void save_blankMedicineName_rejected() {
        PrescriptionRequest req = new PrescriptionRequest(null, null,
                List.of(item("   ", "1", 1, null, null)));

        assertThatThrownBy(() -> service.save(BOOKING_ID, DOCTOR, req))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Tên thuốc");
    }

    @Test
    void save_medicineNameTooLong_rejected() {
        PrescriptionRequest req = new PrescriptionRequest(null, null,
                List.of(item("a".repeat(256), "1", 1, null, null)));

        assertThatThrownBy(() -> service.save(BOOKING_ID, DOCTOR, req))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Tên thuốc");
    }

    @Test
    void save_blankDosage_rejected() {
        PrescriptionRequest req = new PrescriptionRequest(null, null,
                List.of(item("Paracetamol", " ", 1, null, null)));

        assertThatThrownBy(() -> service.save(BOOKING_ID, DOCTOR, req))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Liều");
    }

    @Test
    void save_dosageTooLong_rejected() {
        PrescriptionRequest req = new PrescriptionRequest(null, null,
                List.of(item("Paracetamol", "d".repeat(101), 1, null, null)));

        assertThatThrownBy(() -> service.save(BOOKING_ID, DOCTOR, req))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Liều");
    }

    @Test
    void save_noTimeOfDayChosen_rejected() {
        PrescriptionRequest req = new PrescriptionRequest(null, null, List.of(
                new PrescriptionRequest.Item("Paracetamol", "1", false, false, false, false, 1, null, null)));

        assertThatThrownBy(() -> service.save(BOOKING_ID, DOCTOR, req))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("buổi uống");
    }

    @Test
    void save_daysZero_rejected() {
        PrescriptionRequest req = new PrescriptionRequest(null, null,
                List.of(item("Paracetamol", "1", 0, null, null)));

        assertThatThrownBy(() -> service.save(BOOKING_ID, DOCTOR, req))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Số ngày");
    }

    @Test
    void save_daysAbove365_rejected() {
        PrescriptionRequest req = new PrescriptionRequest(null, null,
                List.of(item("Paracetamol", "1", 366, null, null)));

        assertThatThrownBy(() -> service.save(BOOKING_ID, DOCTOR, req))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Số ngày");
    }

    @Test
    void save_quantityTooLong_rejected() {
        PrescriptionRequest req = new PrescriptionRequest(null, null,
                List.of(item("Paracetamol", "1", 1, "q".repeat(51), null)));

        assertThatThrownBy(() -> service.save(BOOKING_ID, DOCTOR, req))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Số lượng");
    }

    @Test
    void save_noteTooLong_rejected() {
        PrescriptionRequest req = new PrescriptionRequest(null, null,
                List.of(item("Paracetamol", "1", 1, null, "n".repeat(256))));

        assertThatThrownBy(() -> service.save(BOOKING_ID, DOCTOR, req))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Ghi chú");
    }

    // ---------- save: chẩn đoán ----------

    @Test
    void save_noMedicalRecord_rejected() {
        when(medicalRecordRepository.findByBookingId(BOOKING_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.save(BOOKING_ID, DOCTOR, validRequest(null)))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("chẩn đoán");
    }

    @Test
    void save_recordWithBlankDiagnoses_rejected() {
        record.setFinalDiagnosis("  ");
        record.setInitialDiagnosis(null);

        assertThatThrownBy(() -> service.save(BOOKING_ID, DOCTOR, validRequest(null)))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("chẩn đoán");
    }

    @Test
    void save_newPrescription_blankOptionalFieldsBecomeNull_andFallsBackToInitialDiagnosis() {
        record.setFinalDiagnosis("   ");
        when(prescriptionRepository.findByBooking_BookingId(BOOKING_ID)).thenReturn(Optional.empty());
        when(prescriptionRepository.saveAndFlush(any(Prescription.class)))
                .thenAnswer(inv -> inv.getArgument(0));
        PrescriptionRequest req = new PrescriptionRequest(null, "   ",
                List.of(item("Paracetamol", "1 vien", 3, "   ", "  ")));

        PrescriptionResponse resp = service.save(BOOKING_ID, DOCTOR, req);

        assertThat(resp.diagnosis()).isEqualTo("Ban dau");
        assertThat(resp.advice()).isNull();
        assertThat(resp.items()).hasSize(1);
        assertThat(resp.items().get(0).quantity()).isNull();
        assertThat(resp.items().get(0).note()).isNull();
        assertThat(resp.items().get(0).sortOrder()).isEqualTo(0);
        assertThat(resp.updatedAt()).isNotNull();
    }

    // ---------- save: token cập nhật ----------

    @Test
    void save_sameTokenAsNow_bumpsUpdatedAtByOneMicro() {
        LocalDateTime old = LocalDateTime.now().plusHours(1);
        Prescription p = existingPrescription(old);
        when(prescriptionRepository.findByBooking_BookingId(BOOKING_ID)).thenReturn(Optional.of(p));
        when(prescriptionRepository.saveAndFlush(any(Prescription.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        PrescriptionResponse resp = service.save(BOOKING_ID, DOCTOR, validRequest(old));

        assertThat(resp.updatedAt()).isEqualTo(old.plusNanos(1_000));
    }

    @Test
    void save_existingPrescriptionWithoutToken_conflict() {
        Prescription p = existingPrescription(LocalDateTime.now());
        when(prescriptionRepository.findByBooking_BookingId(BOOKING_ID)).thenReturn(Optional.of(p));

        assertThatThrownBy(() -> service.save(BOOKING_ID, DOCTOR, validRequest(null)))
                .isInstanceOf(ConflictException.class);
    }
}
