package com.andysmiledental.api.service;

import com.andysmiledental.api.entity.*;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.*;
import com.andysmiledental.api.service.impl.shared.InvoiceServiceImpl;
import com.andysmiledental.api.service.interfaces.shared.INotificationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class InvoiceServiceTest {

    @Mock InvoiceRepository invoiceRepository;
    @Mock InvoiceItemRepository invoiceItemRepository;
    @Mock BookingRepository bookingRepository;
    @Mock DentalServiceRepository dentalServiceRepository;
    @Mock AccountRepository accountRepository;
    @Mock INotificationService notificationService;
    @Mock MedicalRecordRepository medicalRecordRepository;
    @Mock RecordEntryRepository recordEntryRepository;
    @Mock PaymentScheduleRepository paymentScheduleRepository;
    @Mock TreatmentSessionRepository treatmentSessionRepository;
    @Mock TreatmentPlanRepository treatmentPlanRepository;
    @Mock ServiceOrderRepository serviceOrderRepository;

    @InjectMocks
    InvoiceServiceImpl invoiceService;

    // Dữ liệu dùng chung giữa các test
    private Staff doctor;
    private DoctorSchedule schedule;
    private PatientProfile patientProfile;
    private Booking booking;

    @BeforeEach
    void setUp() {
        // Bác sĩ
        doctor = new Staff();
        doctor.setStaffId("staff-001");

        // Slot lịch — gắn bác sĩ
        schedule = new DoctorSchedule();
        schedule.setDoctorScheduleId("sched-001");
        schedule.setDoctor(doctor);

        // Bệnh nhân
        Patient patient = new Patient();
        patient.setPatientId("patient-001");
        patient.setFullName("Nguyen Van A");
        patient.setPhoneNumber("0900000001");
        patient.setGender(0);

        // Hồ sơ bệnh nhân — gắn patient để toResponse() không NPE
        patientProfile = new PatientProfile();
        patientProfile.setPatientProfileId("profile-001");
        patientProfile.setPatient(patient);

        // Booking đang IN_PROGRESS (status = 3)
        booking = Booking.builder()
                .bookingId("booking-001")
                .bookingCode("AND-20260915-001")
                .bookingStatus(3)
                .paymentStatus(0)
                .doctorSchedule(schedule)
                .patientProfile(patientProfile)
                .build();
    }

    // Tạo Invoice DRAFT dùng chung, items dạng mutable ArrayList
    private Invoice buildDraftInvoice(List<InvoiceItem> items) {
        Invoice inv = Invoice.builder()
                .invoiceId("invoice-001")
                .booking(booking)
                .deposit(false)
                .status(0) // DRAFT
                .totalAmount(BigDecimal.valueOf(500_000))
                .discountAmount(BigDecimal.ZERO)
                .finalAmount(BigDecimal.valueOf(500_000))
                .build();
        // Builder.Default tạo list không thể mock, cần set lại thủ công
        inv.setItems(new ArrayList<>(items));
        return inv;
    }

    /* ═══════════════════════════════════════════════════
       A1 — confirmInvoice
       ═══════════════════════════════════════════════════ */

    @Test
    @DisplayName("A1.1 — confirmInvoice: DRAFT có item → chuyển PENDING, booking chuyển WAITING_PAYMENT")
    void confirmInvoice_draft_hasItem_success() {
        // Chuẩn bị item trong invoice
        InvoiceItem item = new InvoiceItem();
        item.setInvoiceItemId("item-001");
        item.setSubtotal(BigDecimal.valueOf(500_000));

        Invoice invoice = buildDraftInvoice(List.of(item));

        when(invoiceRepository.findById("invoice-001")).thenReturn(Optional.of(invoice));
        when(invoiceRepository.save(any())).thenAnswer(i -> i.getArgument(0));
        when(bookingRepository.save(any())).thenAnswer(i -> i.getArgument(0));

        invoiceService.confirmInvoice("invoice-001", "staff-001");

        // Invoice phải chuyển PENDING (1)
        assertThat(invoice.getStatus()).isEqualTo(1);
        // discount luôn = 0, final = total
        assertThat(invoice.getDiscountAmount()).isEqualByComparingTo(BigDecimal.ZERO);
        assertThat(invoice.getFinalAmount()).isEqualByComparingTo(invoice.getTotalAmount());
        // Booking phải chuyển WAITING_PAYMENT (7)
        assertThat(booking.getBookingStatus()).isEqualTo(7);
        verify(invoiceRepository).save(invoice);
        verify(bookingRepository).save(booking);
    }

    @Test
    @DisplayName("A1.2 — confirmInvoice: DRAFT không có item → throw BadRequestException")
    void confirmInvoice_draft_noItem_throws() {
        // Invoice DRAFT nhưng items rỗng
        Invoice invoice = buildDraftInvoice(List.of());

        when(invoiceRepository.findById("invoice-001")).thenReturn(Optional.of(invoice));

        assertThatThrownBy(() -> invoiceService.confirmInvoice("invoice-001", "staff-001"))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("ít nhất một dịch vụ");

        // Không được lưu gì cả
        verify(invoiceRepository, never()).save(any());
        verify(bookingRepository, never()).save(any());
    }

    @Test
    @DisplayName("A1.3 — confirmInvoice: invoice đã PENDING → throw BadRequestException")
    void confirmInvoice_alreadyPending_throws() {
        InvoiceItem item = new InvoiceItem();
        item.setInvoiceItemId("item-001");
        item.setSubtotal(BigDecimal.valueOf(500_000));

        Invoice invoice = buildDraftInvoice(List.of(item));
        invoice.setStatus(1); // Đã PENDING rồi

        when(invoiceRepository.findById("invoice-001")).thenReturn(Optional.of(invoice));

        assertThatThrownBy(() -> invoiceService.confirmInvoice("invoice-001", "staff-001"))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("DRAFT");
    }

    @Test
    @DisplayName("A1.4 — confirmInvoice: bác sĩ không phải chủ booking → throw AccessDeniedException")
    void confirmInvoice_wrongDoctor_throws() {
        InvoiceItem item = new InvoiceItem();
        item.setSubtotal(BigDecimal.valueOf(500_000));

        Invoice invoice = buildDraftInvoice(List.of(item));

        when(invoiceRepository.findById("invoice-001")).thenReturn(Optional.of(invoice));

        // Truyền staffId khác với doctor của booking
        assertThatThrownBy(() -> invoiceService.confirmInvoice("invoice-001", "staff-WRONG"))
                .isInstanceOf(com.andysmiledental.api.exception.AccessDeniedException.class);
    }

    /* ═══════════════════════════════════════════════════
       A2 — markPaid
       ═══════════════════════════════════════════════════ */

    @Test
    @DisplayName("A2.1 — markPaid: PENDING → PAID, booking DONE, ghi cashierAccountId, gửi notification")
    void markPaid_pending_success() {
        InvoiceItem item = new InvoiceItem();
        item.setSubtotal(BigDecimal.valueOf(500_000));

        Invoice invoice = buildDraftInvoice(List.of(item));
        invoice.setStatus(1); // PENDING

        // Bệnh nhân có account để nhận notification
        Account patientAccount = Account.builder()
                .accountId("acc-patient-001")
                .noshowCount(0)
                .consecutiveNoshowCount(0)
                .noshowUnlockCount(0)
                .cancelCount(0)
                .build();
        patientProfile.setAccount(patientAccount);

        Account cashier = Account.builder()
                .accountId("acc-cashier-001")
                .noshowCount(0)
                .consecutiveNoshowCount(0)
                .noshowUnlockCount(0)
                .cancelCount(0)
                .build();

        when(invoiceRepository.findById("invoice-001")).thenReturn(Optional.of(invoice));
        when(accountRepository.findById("acc-cashier-001")).thenReturn(Optional.of(cashier));
        when(invoiceRepository.save(any())).thenAnswer(i -> i.getArgument(0));
        when(bookingRepository.save(any())).thenAnswer(i -> i.getArgument(0));

        invoiceService.markPaid("invoice-001", 0, "acc-cashier-001");

        // Invoice phải chuyển PAID (2)
        assertThat(invoice.getStatus()).isEqualTo(2);
        // Cashier được ghi nhận
        assertThat(invoice.getPaidByAccount()).isEqualTo(cashier);
        // paymentMethod được set
        assertThat(invoice.getPaymentMethod()).isEqualTo(0);
        // paidAt phải có giá trị
        assertThat(invoice.getPaidAt()).isNotNull();
        // Booking phải chuyển DONE (4) và PAID
        assertThat(booking.getBookingStatus()).isEqualTo(4);
        assertThat(booking.getPaymentStatus()).isEqualTo(1);
        // Gửi notification cho bệnh nhân
        verify(notificationService).createNotification(
                eq("acc-patient-001"), any(), any(), eq(2), eq("booking-001"));
    }

    @Test
    @DisplayName("A2.2 — markPaid: invoice không phải PENDING → throw BadRequestException")
    void markPaid_notPending_throws() {
        Invoice invoice = buildDraftInvoice(List.of());
        invoice.setStatus(0); // DRAFT, không phải PENDING

        when(invoiceRepository.findById("invoice-001")).thenReturn(Optional.of(invoice));

        assertThatThrownBy(() -> invoiceService.markPaid("invoice-001", 0, "acc-cashier-001"))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("PENDING");

        verify(invoiceRepository, never()).save(any());
        verify(bookingRepository, never()).save(any());
    }

    @Test
    @DisplayName("A2.3 — markPaid: cashierAccountId không tồn tại → throw NotFoundException")
    void markPaid_cashierNotFound_throws() {
        Invoice invoice = buildDraftInvoice(List.of());
        invoice.setStatus(1); // PENDING

        when(invoiceRepository.findById("invoice-001")).thenReturn(Optional.of(invoice));
        when(accountRepository.findById("acc-cashier-FAKE")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> invoiceService.markPaid("invoice-001", 0, "acc-cashier-FAKE"))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    @DisplayName("A2.4 — markPaid: bệnh nhân walk-in (account = null) → PAID thành công, không gửi notification")
    void markPaid_walkIn_noNotification() {
        InvoiceItem item = new InvoiceItem();
        item.setSubtotal(BigDecimal.valueOf(300_000));

        Invoice invoice = buildDraftInvoice(List.of(item));
        invoice.setStatus(1); // PENDING

        // Walk-in: patientProfile không có account
        patientProfile.setAccount(null);

        Account cashier = Account.builder()
                .accountId("acc-cashier-001")
                .noshowCount(0)
                .consecutiveNoshowCount(0)
                .noshowUnlockCount(0)
                .cancelCount(0)
                .build();

        when(invoiceRepository.findById("invoice-001")).thenReturn(Optional.of(invoice));
        when(accountRepository.findById("acc-cashier-001")).thenReturn(Optional.of(cashier));
        when(invoiceRepository.save(any())).thenAnswer(i -> i.getArgument(0));
        when(bookingRepository.save(any())).thenAnswer(i -> i.getArgument(0));

        invoiceService.markPaid("invoice-001", 0, "acc-cashier-001");

        assertThat(invoice.getStatus()).isEqualTo(2);
        // Không gửi notification vì không có account
        verify(notificationService, never()).createNotification(any(), any(), any(), anyInt(), any());
    }
}
