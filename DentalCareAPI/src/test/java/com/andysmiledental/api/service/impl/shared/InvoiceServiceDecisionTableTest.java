// FILE LƯU TẠM (J1). Đích sau khi duyệt: DentalCareAPI/src/test/java/com/andysmiledental/api/service/impl/shared/InvoiceServiceDecisionTableTest.java
// Mục tiêu: phủ createDraft, addItem, removeItem của InvoiceServiceImpl theo bảng quyết định.
package com.andysmiledental.api.service.impl.shared;

import jakarta.persistence.EntityManager;
import com.andysmiledental.api.dto.request.invoice.AddInvoiceItemRequest;
import com.andysmiledental.api.dto.request.invoice.CreateDraftInvoiceRequest;
import com.andysmiledental.api.entity.*;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.payment.service.PaymentCompletionService;
import com.andysmiledental.api.repository.*;
import com.andysmiledental.api.service.interfaces.shared.INotificationService;
import com.andysmiledental.api.sse.BookingSsePublisher;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class InvoiceServiceDecisionTableTest {

    @Mock InvoiceRepository invoiceRepository;
    @Mock InvoiceItemRepository invoiceItemRepository;
    @Mock BookingRepository bookingRepository;
    @Mock DentalServiceRepository dentalServiceRepository;
    @Mock AccountRepository accountRepository;
    @Mock INotificationService notificationService;
    @Mock MedicalRecordRepository medicalRecordRepository;
    @Mock RecordEntryRepository recordEntryRepository;
    @Mock PaymentScheduleRepository paymentScheduleRepository;
    @Mock PaymentTransactionRepository paymentTransactionRepository;
    @Mock TreatmentSessionRepository treatmentSessionRepository;
    @Mock TreatmentPlanRepository treatmentPlanRepository;
    @Mock ServiceOrderRepository serviceOrderRepository;
    @Mock PaymentCompletionService paymentCompletionService;
    @Mock BookingStatusHistoryRepository bookingStatusHistoryRepository;
    @Mock QueueCommandService queueCommandService;
    @Mock IdempotencyService idempotencyService;
    @Mock BookingSsePublisher bookingSsePublisher;

    // Service đọc lại hóa đơn sau khi khóa (DEF-02)
    @Mock EntityManager entityManager;

    @InjectMocks
    InvoiceServiceImpl invoiceService;

    private static final String STAFF_OWNER = "staff-001";
    private static final String STAFF_OTHER = "staff-999";

    private Booking booking;

    @BeforeEach
    void setUp() {
        Staff doctor = new Staff();
        doctor.setStaffId(STAFF_OWNER);

        DoctorSchedule schedule = new DoctorSchedule();
        schedule.setDoctorScheduleId("sched-001");
        schedule.setDoctor(doctor);

        Patient patient = new Patient();
        patient.setPatientId("patient-001");
        patient.setFullName("Nguyen Van A");
        patient.setPhoneNumber("0900000001");
        patient.setGender(0);

        PatientProfile profile = new PatientProfile();
        profile.setPatientProfileId("profile-001");
        profile.setPatient(patient);

        booking = Booking.builder()
                .bookingId("booking-001")
                .bookingCode("AND-20260915-001")
                .bookingStatus(3)
                .paymentStatus(0)
                .doctorSchedule(schedule)
                .patientProfile(profile)
                .build();
    }

    private Invoice draftInvoice(BigDecimal... itemSubtotals) {
        Invoice inv = Invoice.builder()
                .invoiceId("invoice-001")
                .booking(booking)
                .deposit(false)
                .status(0)
                .totalAmount(BigDecimal.ZERO)
                .discountAmount(BigDecimal.ZERO)
                .finalAmount(BigDecimal.ZERO)
                .build();
        inv.setItems(new ArrayList<>());
        for (BigDecimal s : itemSubtotals) {
            InvoiceItem it = new InvoiceItem();
            it.setInvoiceItemId("item-" + s);
            it.setSubtotal(s);
            it.setInvoice(inv);
            inv.getItems().add(it);
        }
        return inv;
    }

    /* ═══════════════════════════════════════════════════
       createDraft: bảng quyết định trên trạng thái booking, quyền bác sĩ, liên kết khoản thu
       ═══════════════════════════════════════════════════ */

    @Test
    @DisplayName("D1.1 createDraft từ chối booking không ở trạng thái khám (status khác 3 và 7)")
    void createDraft_bookingNotInProgress_rejected() {
        booking.setBookingStatus(1);
        when(bookingRepository.findByIdWithLock("booking-001")).thenReturn(Optional.of(booking));

        assertThatThrownBy(() -> invoiceService.createDraft("booking-001", STAFF_OWNER, null))
                .isInstanceOf(BadRequestException.class);
        verify(invoiceRepository, never()).save(any());
    }

    @Test
    @DisplayName("D1.2 createDraft với status 7 nhưng chưa có clinicalCompletedAt thì từ chối")
    void createDraft_status7WithoutClinicalCompletion_rejected() {
        booking.setBookingStatus(7);
        booking.setClinicalCompletedAt(null);
        when(bookingRepository.findByIdWithLock("booking-001")).thenReturn(Optional.of(booking));

        assertThatThrownBy(() -> invoiceService.createDraft("booking-001", STAFF_OWNER, null))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("D1.3 createDraft với status 7 đã có clinicalCompletedAt được tạo nháp mới")
    void createDraft_status7WithClinicalCompletion_allowed() {
        booking.setBookingStatus(7);
        booking.setClinicalCompletedAt(java.time.LocalDateTime.now());
        when(bookingRepository.findByIdWithLock("booking-001")).thenReturn(Optional.of(booking));
        when(invoiceRepository.findActiveByBookingId("booking-001")).thenReturn(Optional.empty());

        invoiceService.createDraft("booking-001", STAFF_OWNER, null);

        verify(invoiceRepository).save(any(Invoice.class));
    }

    @Test
    @DisplayName("D1.4 createDraft do bác sĩ không phụ trách lịch thì từ chối")
    void createDraft_notOwnerDoctor_denied() {
        when(bookingRepository.findByIdWithLock("booking-001")).thenReturn(Optional.of(booking));

        assertThatThrownBy(() -> invoiceService.createDraft("booking-001", STAFF_OTHER, null))
                .isInstanceOf(AccessDeniedException.class);
        verify(invoiceRepository, never()).save(any());
    }

    @Test
    @DisplayName("D1.5 createDraft truyền cả paymentScheduleId và treatmentSessionId thì từ chối")
    void createDraft_bothScheduleAndSession_rejected() {
        when(bookingRepository.findByIdWithLock("booking-001")).thenReturn(Optional.of(booking));
        CreateDraftInvoiceRequest req = new CreateDraftInvoiceRequest("ps-1", "ts-1");

        assertThatThrownBy(() -> invoiceService.createDraft("booking-001", STAFF_OWNER, req))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("D1.6 createDraft với paymentScheduleId không tồn tại thì báo NotFound")
    void createDraft_scheduleNotFound_notFound() {
        when(bookingRepository.findByIdWithLock("booking-001")).thenReturn(Optional.of(booking));
        when(paymentScheduleRepository.findById("ps-404")).thenReturn(Optional.empty());
        CreateDraftInvoiceRequest req = new CreateDraftInvoiceRequest("ps-404", null);

        assertThatThrownBy(() -> invoiceService.createDraft("booking-001", STAFF_OWNER, req))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    @DisplayName("D1.7 createDraft với kỳ thanh toán đã thu (status 1) thì từ chối")
    void createDraft_scheduleAlreadyPaid_rejected() {
        when(bookingRepository.findByIdWithLock("booking-001")).thenReturn(Optional.of(booking));
        PaymentSchedule paid = new PaymentSchedule();
        paid.setStatus(1);
        when(paymentScheduleRepository.findById("ps-1")).thenReturn(Optional.of(paid));
        CreateDraftInvoiceRequest req = new CreateDraftInvoiceRequest("ps-1", null);

        assertThatThrownBy(() -> invoiceService.createDraft("booking-001", STAFF_OWNER, req))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("D1.8 createDraft khi đã có hóa đơn đang hoạt động thì trả về hóa đơn cũ, không lưu mới")
    void createDraft_existingActiveInvoice_returnsExisting() {
        when(bookingRepository.findByIdWithLock("booking-001")).thenReturn(Optional.of(booking));
        Invoice existing = draftInvoice();
        when(invoiceRepository.findActiveByBookingId("booking-001")).thenReturn(Optional.of(existing));

        var response = invoiceService.createDraft("booking-001", STAFF_OWNER, null);

        assertThat(response).isNotNull();
        verify(invoiceRepository, never()).save(any());
    }

    /* ═══════════════════════════════════════════════════
       addItem: bảng quyết định trạng thái hóa đơn, dịch vụ, tính tiền
       ═══════════════════════════════════════════════════ */

    @Test
    @DisplayName("D2.1 addItem từ chối khi hóa đơn không ở DRAFT")
    void addItem_invoiceNotDraft_rejected() {
        Invoice pending = draftInvoice();
        pending.setStatus(1);
        when(invoiceRepository.findById("invoice-001")).thenReturn(Optional.of(pending));
        AddInvoiceItemRequest req = new AddInvoiceItemRequest(null, "Trám răng", BigDecimal.valueOf(100_000), 1);

        assertThatThrownBy(() -> invoiceService.addItem("invoice-001", req, STAFF_OWNER))
                .isInstanceOf(BadRequestException.class);
        verify(invoiceItemRepository, never()).save(any());
    }

    @Test
    @DisplayName("D2.2 addItem của bác sĩ không phụ trách thì từ chối")
    void addItem_notOwner_denied() {
        Invoice draft = draftInvoice();
        when(invoiceRepository.findById("invoice-001")).thenReturn(Optional.of(draft));
        AddInvoiceItemRequest req = new AddInvoiceItemRequest(null, "Trám răng", BigDecimal.valueOf(100_000), 1);

        assertThatThrownBy(() -> invoiceService.addItem("invoice-001", req, STAFF_OTHER))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    @DisplayName("D2.3 addItem có serviceId không tồn tại thì báo NotFound")
    void addItem_serviceIdNotFound_notFound() {
        when(invoiceRepository.findById("invoice-001")).thenReturn(Optional.of(draftInvoice()));
        when(dentalServiceRepository.findById(999)).thenReturn(Optional.empty());
        AddInvoiceItemRequest req = new AddInvoiceItemRequest("999", null, BigDecimal.valueOf(100_000), 1);

        assertThatThrownBy(() -> invoiceService.addItem("invoice-001", req, STAFF_OWNER))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    @DisplayName("D2.4 addItem có serviceId và description trống thì lấy tên dịch vụ từ DB")
    void addItem_serviceIdWithoutDescription_usesServiceName() {
        when(invoiceRepository.findById("invoice-001")).thenReturn(Optional.of(draftInvoice()));
        DentalService service = new DentalService();
        service.setServiceName("Nhổ răng khôn");
        when(dentalServiceRepository.findById(5)).thenReturn(Optional.of(service));
        AddInvoiceItemRequest req = new AddInvoiceItemRequest("5", "", BigDecimal.valueOf(200_000), 2);

        invoiceService.addItem("invoice-001", req, STAFF_OWNER);

        verify(invoiceItemRepository).save(argThat(item ->
                "Nhổ răng khôn".equals(item.getDescription())
                        && item.getSubtotal().compareTo(BigDecimal.valueOf(400_000)) == 0));
    }

    @Test
    @DisplayName("D2.5 addItem tính subtotal = đơn giá x số lượng và cộng vào tổng hóa đơn")
    void addItem_success_recalculatesTotal() {
        Invoice draft = draftInvoice(BigDecimal.valueOf(100_000));
        when(invoiceRepository.findById("invoice-001")).thenReturn(Optional.of(draft));
        AddInvoiceItemRequest req = new AddInvoiceItemRequest(null, "Lấy cao răng", BigDecimal.valueOf(150_000), 3);

        invoiceService.addItem("invoice-001", req, STAFF_OWNER);

        assertThat(draft.getTotalAmount()).isEqualByComparingTo(BigDecimal.valueOf(550_000));
        assertThat(draft.getFinalAmount()).isEqualByComparingTo(BigDecimal.valueOf(550_000));
        verify(invoiceRepository).save(draft);
    }

    /* ═══════════════════════════════════════════════════
       removeItem: bảng quyết định trạng thái, item tồn tại, item thuộc hóa đơn
       ═══════════════════════════════════════════════════ */

    @Test
    @DisplayName("D3.1 removeItem từ chối khi hóa đơn không ở DRAFT")
    void removeItem_invoiceNotDraft_rejected() {
        Invoice paid = draftInvoice(BigDecimal.valueOf(100_000));
        paid.setStatus(2);
        when(invoiceRepository.findById("invoice-001")).thenReturn(Optional.of(paid));

        assertThatThrownBy(() -> invoiceService.removeItem("invoice-001", "item-100000", STAFF_OWNER))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("D3.2 removeItem với itemId không tồn tại thì báo NotFound")
    void removeItem_itemNotFound_notFound() {
        when(invoiceRepository.findById("invoice-001")).thenReturn(Optional.of(draftInvoice()));
        when(invoiceItemRepository.findById("item-404")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> invoiceService.removeItem("invoice-001", "item-404", STAFF_OWNER))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    @DisplayName("D3.3 removeItem với item thuộc hóa đơn khác thì từ chối")
    void removeItem_itemOfOtherInvoice_rejected() {
        when(invoiceRepository.findById("invoice-001")).thenReturn(Optional.of(draftInvoice()));
        Invoice other = draftInvoice();
        other.setInvoiceId("invoice-999");
        InvoiceItem foreign = new InvoiceItem();
        foreign.setInvoiceItemId("item-foreign");
        foreign.setInvoice(other);
        when(invoiceItemRepository.findById("item-foreign")).thenReturn(Optional.of(foreign));

        assertThatThrownBy(() -> invoiceService.removeItem("invoice-001", "item-foreign", STAFF_OWNER))
                .isInstanceOf(BadRequestException.class);
        verify(invoiceItemRepository, never()).delete(any());
    }

    @Test
    @DisplayName("D3.4 removeItem hợp lệ xóa item và cập nhật lại tổng tiền")
    void removeItem_success_recalculatesTotal() {
        Invoice draft = draftInvoice(BigDecimal.valueOf(100_000), BigDecimal.valueOf(250_000));
        when(invoiceRepository.findById("invoice-001")).thenReturn(Optional.of(draft));
        InvoiceItem target = draft.getItems().get(1);
        when(invoiceItemRepository.findById(target.getInvoiceItemId())).thenReturn(Optional.of(target));

        invoiceService.removeItem("invoice-001", target.getInvoiceItemId(), STAFF_OWNER);

        verify(invoiceItemRepository).delete(target);
        assertThat(draft.getTotalAmount()).isEqualByComparingTo(BigDecimal.valueOf(100_000));
        assertThat(draft.getItems()).hasSize(1);
    }
}
