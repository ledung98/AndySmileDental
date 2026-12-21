package com.andysmiledental.api.service;

import jakarta.persistence.EntityManager;
import com.andysmiledental.api.constant.InvoiceCollectionFlow;
import com.andysmiledental.api.entity.*;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.*;
import com.andysmiledental.api.payment.service.PaymentCompletionService;
import com.andysmiledental.api.service.impl.shared.InvoiceServiceImpl;
import com.andysmiledental.api.service.impl.shared.IdempotencyService;
import com.andysmiledental.api.service.impl.shared.QueueCommandService;
import com.andysmiledental.api.service.interfaces.shared.INotificationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDateTime;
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
    @Mock PaymentCompletionService paymentCompletionService;
    @Mock BookingStatusHistoryRepository bookingStatusHistoryRepository;
    @Mock QueueCommandService queueCommandService;
    @Mock IdempotencyService idempotencyService;

    // Service đọc lại hóa đơn sau khi khóa (DEF-02)
    @Mock EntityManager entityManager;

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
    @DisplayName("A1.1 confirmInvoice thu sau khám giữ Booking IN_PROGRESS")
    void confirmInvoice_draft_hasItem_success() {
        // Chuẩn bị item trong invoice
        InvoiceItem item = new InvoiceItem();
        item.setInvoiceItemId("item-001");
        item.setSubtotal(BigDecimal.valueOf(500_000));

        Invoice invoice = buildDraftInvoice(List.of(item));

        when(bookingRepository.findByIdWithLock("booking-001")).thenReturn(Optional.of(booking));
        when(invoiceRepository.findMainByBookingIdWithLock("booking-001")).thenReturn(Optional.of(invoice));
        when(idempotencyService.begin(anyString(), anyString(), anyString(), anyString()))
                .thenReturn(new IdempotencyService.IdempotencyDecision(new IdempotencyRecord(), false));
        when(invoiceRepository.save(any())).thenAnswer(i -> i.getArgument(0));
        invoiceService.confirmInvoice("booking-001", "staff-001",
                InvoiceCollectionFlow.POST_EXAM, "key-confirm-001");

        // Invoice phải chuyển PENDING (1)
        assertThat(invoice.getStatus()).isEqualTo(1);
        // discount luôn = 0, final = total
        assertThat(invoice.getDiscountAmount()).isEqualByComparingTo(BigDecimal.ZERO);
        assertThat(invoice.getFinalAmount()).isEqualByComparingTo(invoice.getTotalAmount());
        // Bác sĩ chưa hoàn thành chuyên môn nên Booking vẫn đang khám.
        assertThat(booking.getBookingStatus()).isEqualTo(3);
        assertThat(invoice.getCollectionFlow()).isEqualTo(InvoiceCollectionFlow.POST_EXAM);
        verify(invoiceRepository).save(invoice);
        verify(bookingRepository, never()).save(any());
        verify(queueCommandService, never()).markCompleted(any(), any());
    }

    @Test
    @DisplayName("A1.2 — confirmInvoice: DRAFT không có item → throw BadRequestException")
    void confirmInvoice_draft_noItem_throws() {
        // Invoice DRAFT nhưng items rỗng
        Invoice invoice = buildDraftInvoice(List.of());

        when(bookingRepository.findByIdWithLock("booking-001")).thenReturn(Optional.of(booking));
        when(invoiceRepository.findMainByBookingIdWithLock("booking-001")).thenReturn(Optional.of(invoice));
        when(idempotencyService.begin(anyString(), anyString(), anyString(), anyString()))
                .thenReturn(new IdempotencyService.IdempotencyDecision(new IdempotencyRecord(), false));

        assertThatThrownBy(() -> invoiceService.confirmInvoice("booking-001", "staff-001",
                InvoiceCollectionFlow.POST_EXAM, "key-confirm-002"))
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

        when(bookingRepository.findByIdWithLock("booking-001")).thenReturn(Optional.of(booking));
        when(invoiceRepository.findMainByBookingIdWithLock("booking-001")).thenReturn(Optional.of(invoice));
        when(idempotencyService.begin(anyString(), anyString(), anyString(), anyString()))
                .thenReturn(new IdempotencyService.IdempotencyDecision(new IdempotencyRecord(), false));

        assertThatThrownBy(() -> invoiceService.confirmInvoice("booking-001", "staff-001",
                InvoiceCollectionFlow.POST_EXAM, "key-confirm-003"))
                .isInstanceOf(com.andysmiledental.api.exception.ConflictException.class)
                .hasMessageContaining("DRAFT");
    }

    @Test
    @DisplayName("A1.4 — confirmInvoice: bác sĩ không phải chủ booking → throw AccessDeniedException")
    void confirmInvoice_wrongDoctor_throws() {
        InvoiceItem item = new InvoiceItem();
        item.setSubtotal(BigDecimal.valueOf(500_000));

        Invoice invoice = buildDraftInvoice(List.of(item));

        when(bookingRepository.findByIdWithLock("booking-001")).thenReturn(Optional.of(booking));

        // Truyền staffId khác với doctor của booking
        assertThatThrownBy(() -> invoiceService.confirmInvoice("booking-001", "staff-WRONG",
                InvoiceCollectionFlow.POST_EXAM, "key-confirm-004"))
                .isInstanceOf(com.andysmiledental.api.exception.AccessDeniedException.class);
    }

    @Test
    @DisplayName("A2.1 - markPaid OFFLINE: chuyển xử lý sang PaymentCompletionService")
    void markPaid_offline_delegatesToCompletionService() {
        Invoice invoice = buildDraftInvoice(List.of());
        invoice.setStatus(2);
        invoice.setPaymentMethod(0);
        when(invoiceRepository.findById("invoice-001")).thenReturn(Optional.of(invoice));
        when(bookingRepository.findByIdWithLock("booking-001")).thenReturn(Optional.of(booking));
        when(invoiceRepository.findByIdForPaymentCompletion("invoice-001"))
                .thenReturn(Optional.of(invoice));
        when(idempotencyService.begin(anyString(), anyString(), anyString(), anyString()))
                .thenReturn(new IdempotencyService.IdempotencyDecision(new IdempotencyRecord(), false));
        when(paymentCompletionService.completeOffline("invoice-001", "acc-cashier-001"))
                .thenReturn(invoice);

        invoiceService.markPaid("invoice-001", 0, "acc-cashier-001", "key-paid-001");

        verify(paymentCompletionService).completeOffline("invoice-001", "acc-cashier-001");
    }

    @Test
    @DisplayName("A2.2 - markPaid không cho nhân viên tự xác nhận VNPAY")
    void markPaid_vnpay_throws() {
        assertThatThrownBy(() -> invoiceService.markPaid(
                "invoice-001", 1, "acc-cashier-001", "key-paid-002"))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("OFFLINE");
        verifyNoInteractions(paymentCompletionService);
    }

    @Test
    @DisplayName("A2.3 - DEF-02: markPaid replay trả trạng thái đã commit, không trả bản PENDING cũ")
    void markPaid_replay_returnsCommittedStateAfterRefresh() {
        // Request này nạp hóa đơn lúc còn PENDING rồi chờ khóa; request trước đã thu xong
        Invoice stale = buildDraftInvoice(List.of());
        stale.setStatus(1);
        when(invoiceRepository.findById("invoice-001")).thenReturn(Optional.of(stale));
        when(bookingRepository.findByIdWithLock("booking-001")).thenReturn(Optional.of(booking));
        when(invoiceRepository.findByIdForPaymentCompletion("invoice-001")).thenReturn(Optional.of(stale));
        doAnswer(inv -> {
            stale.setStatus(2);
            stale.setPaymentMethod(0);
            stale.setPaidAt(LocalDateTime.now());
            return null;
        }).when(entityManager).refresh(stale);
        when(idempotencyService.begin(anyString(), anyString(), anyString(), anyString()))
                .thenReturn(new IdempotencyService.IdempotencyDecision(new IdempotencyRecord(), true));

        var response = invoiceService.markPaid("invoice-001", 0, "acc-cashier-001", "key-paid-001");

        assertThat(response.getStatus()).isEqualTo(2);
        assertThat(response.getPaidAt()).isNotNull();
        verifyNoInteractions(paymentCompletionService);
        InOrder order = inOrder(invoiceRepository, entityManager, idempotencyService);
        order.verify(invoiceRepository).findByIdForPaymentCompletion("invoice-001");
        order.verify(entityManager).refresh(stale);
        order.verify(idempotencyService).begin(anyString(), anyString(), anyString(), anyString());
    }
}
