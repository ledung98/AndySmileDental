package com.andysmiledental.api.service.impl.shared;

import jakarta.persistence.EntityManager;
import com.andysmiledental.api.constant.InvoiceCollectionFlow;
import com.andysmiledental.api.constant.PaymentMethod;
import com.andysmiledental.api.dto.request.invoice.CreateInvoiceFromServiceOrderRequest;
import com.andysmiledental.api.dto.response.invoice.InvoiceResponse;
import com.andysmiledental.api.entity.*;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.payment.service.PaymentCompletionService;
import com.andysmiledental.api.repository.*;
import com.andysmiledental.api.service.interfaces.shared.INotificationService;
import com.andysmiledental.api.sse.BookingSsePublisher;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Phủ các nhánh còn thiếu của InvoiceServiceImpl: đọc và phân quyền, danh sách thu ngân,
 * hủy hóa đơn, phân loại hóa đơn cũ, tạo từ phiếu chỉ định, tạo từ kỳ thanh toán và xuất PDF.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class InvoiceServiceFlowTest {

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

    private static final String STAFF = "staff-001";
    private static final String CASHIER = "cash-1";

    private Account cashierAccount;
    private Account patientAccount;

    @BeforeEach
    void setUp() {
        cashierAccount = new Account();
        cashierAccount.setAccountId(CASHIER);
        patientAccount = new Account();
        patientAccount.setAccountId("acc-001");
    }

    /* ═══════════════ Helper dựng dữ liệu ═══════════════ */

    private Booking newBooking(String id, int status) {
        Staff doctor = new Staff();
        doctor.setStaffId(STAFF);
        DoctorSchedule schedule = new DoctorSchedule();
        schedule.setDoctor(doctor);

        Patient patient = new Patient();
        patient.setFullName("Nguyen Van A");
        patient.setPatientCode("BN-001");
        patient.setPhoneNumber("0900000001");

        PatientProfile profile = new PatientProfile();
        profile.setPatientProfileId("profile-001");
        profile.setPatient(patient);
        profile.setAccount(patientAccount);

        return Booking.builder()
                .bookingId(id)
                .bookingCode("AND-" + id)
                .bookingStatus(status)
                .doctorSchedule(schedule)
                .patientProfile(profile)
                .build();
    }

    private Invoice newInvoice(String id, Booking booking, int status) {
        Invoice inv = new Invoice();
        inv.setInvoiceId(id);
        inv.setBooking(booking);
        inv.setStatus(status);
        inv.setTotalAmount(BigDecimal.ZERO);
        inv.setDiscountAmount(BigDecimal.ZERO);
        inv.setFinalAmount(BigDecimal.ZERO);
        inv.setCreatedAt(LocalDateTime.now());
        return inv;
    }

    private static InvoiceItem item(String desc, String unit, int qty) {
        BigDecimal price = new BigDecimal(unit);
        return InvoiceItem.builder()
                .invoiceItemId("item-" + desc)
                .description(desc)
                .unitPrice(price)
                .quantity(qty)
                .subtotal(price.multiply(BigDecimal.valueOf(qty)))
                .build();
    }

    /** Idempotency mới, chưa replay. */
    private void idempotencyFresh() {
        when(idempotencyService.begin(any(), any(), any(), any()))
                .thenReturn(new IdempotencyService.IdempotencyDecision(null, false));
    }

    /* ═══════════════ Đọc hóa đơn và phân quyền ═══════════════ */

    @Test
    @DisplayName("F1.1 getInvoiceByBookingId bác sĩ không phụ trách thì từ chối quyền")
    void getInvoice_doctorNotOwner_denied() {
        when(bookingRepository.findById("b-1")).thenReturn(Optional.of(newBooking("b-1", 3)));

        assertThatThrownBy(() -> invoiceService.getInvoiceByBookingId("b-1", "staff-999", true))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    @DisplayName("F1.2 getInvoiceByBookingId bệnh nhân không sở hữu booking thì từ chối quyền")
    void getInvoice_patientNotOwner_denied() {
        when(bookingRepository.findById("b-1")).thenReturn(Optional.of(newBooking("b-1", 3)));

        assertThatThrownBy(() -> invoiceService.getInvoiceByBookingId("b-1", "acc-999", false))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    @DisplayName("F1.3 getInvoiceByBookingId bệnh nhân chủ booking nhưng chưa có hóa đơn thì trả null")
    void getInvoice_patientOwnerNoInvoice_returnsNull() {
        when(bookingRepository.findById("b-1")).thenReturn(Optional.of(newBooking("b-1", 3)));
        when(invoiceRepository.findActiveByBookingId("b-1")).thenReturn(Optional.empty());

        assertThat(invoiceService.getInvoiceByBookingId("b-1", "acc-001", false)).isNull();
    }

    @Test
    @DisplayName("F1.4 getInvoiceByBookingId bác sĩ phụ trách thì trả đủ thông tin hóa đơn và dòng dịch vụ")
    void getInvoice_doctorOwner_mapsResponse() {
        Booking booking = newBooking("b-1", 3);
        Invoice inv = newInvoice("inv-1", booking, 1);
        inv.getItems().add(item("Trám răng", "100000", 2));
        inv.setFinalAmount(new BigDecimal("200000"));
        when(bookingRepository.findById("b-1")).thenReturn(Optional.of(booking));
        when(invoiceRepository.findActiveByBookingId("b-1")).thenReturn(Optional.of(inv));

        InvoiceResponse resp = invoiceService.getInvoiceByBookingId("b-1", STAFF, true);

        assertThat(resp.getInvoiceId()).isEqualTo("inv-1");
        assertThat(resp.getPatientName()).isEqualTo("Nguyen Van A");
        assertThat(resp.getPatientCode()).isEqualTo("BN-001");
        assertThat(resp.getStatus()).isEqualTo(1);
        assertThat(resp.getItems()).hasSize(1);
        assertThat(resp.getItems().get(0).getDescription()).isEqualTo("Trám răng");
        assertThat(resp.getFinalAmount()).isEqualByComparingTo("200000");
    }

    @Test
    @DisplayName("F1.5 getInvoiceByBookingIdForAdmin booking không tồn tại thì báo NotFound")
    void getInvoiceForAdmin_bookingMissing_notFound() {
        when(bookingRepository.findById("b-x")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> invoiceService.getInvoiceByBookingIdForAdmin("b-x"))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    @DisplayName("F1.6 getInvoiceByBookingIdForAdmin booking chưa có hóa đơn thì trả null")
    void getInvoiceForAdmin_noInvoice_returnsNull() {
        when(bookingRepository.findById("b-1")).thenReturn(Optional.of(newBooking("b-1", 3)));
        when(invoiceRepository.findActiveByBookingId("b-1")).thenReturn(Optional.empty());

        assertThat(invoiceService.getInvoiceByBookingIdForAdmin("b-1")).isNull();
    }

    /* ═══════════════ Danh sách thu ngân ═══════════════ */

    @Test
    @DisplayName("F2.1 getPendingInvoices từ khóa trắng thì truyền null và giữ đúng ngày lọc")
    void getPendingInvoices_blankKeyword_passesNull() {
        LocalDate day = LocalDate.of(2026, 12, 19);
        Invoice inv = newInvoice("inv-1", newBooking("b-1", 3), 1);
        when(invoiceRepository.findPendingInvoices(isNull(), eq(day), any()))
                .thenReturn(new PageImpl<>(List.of(inv)));

        var page = invoiceService.getPendingInvoices("   ", day, PageRequest.of(0, 10));

        assertThat(page.getTotalElements()).isEqualTo(1);
        assertThat(page.getContent().get(0).getInvoiceId()).isEqualTo("inv-1");
    }

    @Test
    @DisplayName("F2.2 getPaidInvoices từ khóa có khoảng trắng thì cắt khoảng trắng trước khi tìm")
    void getPaidInvoices_keywordTrimmed() {
        when(invoiceRepository.findPaidInvoices(eq("Nguyen"), isNull(), any()))
                .thenReturn(new PageImpl<>(List.of()));

        var page = invoiceService.getPaidInvoices("  Nguyen ", null, PageRequest.of(0, 10));

        assertThat(page.getContent()).isEmpty();
        verify(invoiceRepository).findPaidInvoices(eq("Nguyen"), isNull(), any());
    }

    /* ═══════════════ Hủy hóa đơn chờ thu ═══════════════ */

    private void stubCancelPath(Invoice inv, Booking booking) {
        when(invoiceRepository.findById(inv.getInvoiceId())).thenReturn(Optional.of(inv));
        when(bookingRepository.findByIdWithLock(booking.getBookingId())).thenReturn(Optional.of(booking));
        when(invoiceRepository.findByIdForPaymentCompletion(inv.getInvoiceId())).thenReturn(Optional.of(inv));
        idempotencyFresh();
    }

    @Test
    @DisplayName("F3.1 cancelPendingInvoice hóa đơn không ở PENDING thì báo xung đột")
    void cancelPending_notPending_conflict() {
        Booking booking = newBooking("b-1", 3);
        Invoice inv = newInvoice("inv-1", booking, 0);
        stubCancelPath(inv, booking);

        assertThatThrownBy(() -> invoiceService.cancelPendingInvoice("inv-1", CASHIER, null))
                .isInstanceOf(ConflictException.class);
    }

    @Test
    @DisplayName("F3.2 cancelPendingInvoice đang có giao dịch VNPay chờ kết quả thì không cho hủy")
    void cancelPending_vnpayPending_conflict() {
        Booking booking = newBooking("b-1", 3);
        Invoice inv = newInvoice("inv-1", booking, 1);
        stubCancelPath(inv, booking);
        when(paymentTransactionRepository.existsByInvoice_InvoiceIdAndStatusAndExpiresAtAfter(any(), any(), any()))
                .thenReturn(true);

        assertThatThrownBy(() -> invoiceService.cancelPendingInvoice("inv-1", CASHIER, null))
                .isInstanceOf(ConflictException.class);
        verify(invoiceRepository, never()).save(any());
    }

    @Test
    @DisplayName("F3.3 cancelPendingInvoice ca đang khám (3) thì hủy hóa đơn, không đổi trạng thái booking")
    void cancelPending_inProgress_noBookingChange() {
        Booking booking = newBooking("b-1", 3);
        Invoice inv = newInvoice("inv-1", booking, 1);
        stubCancelPath(inv, booking);
        when(accountRepository.findById(CASHIER)).thenReturn(Optional.of(cashierAccount));

        InvoiceResponse resp = invoiceService.cancelPendingInvoice("inv-1", CASHIER, null);

        assertThat(resp.getStatus()).isEqualTo(3);
        assertThat(booking.getBookingStatus()).isEqualTo(3);
        verify(queueCommandService, never()).resumeAfterPayment(any(), any());
        verify(bookingSsePublisher, never()).publishArrivalsChanged(any(), anyInt(), anyString());
    }

    @Test
    @DisplayName("F3.4 cancelPendingInvoice ca chờ thu (7) chưa xong chuyên môn: đưa về IN_PROGRESS, ghi lịch sử, phát SSE")
    void cancelPending_waitingPayment_resetsBooking() {
        Booking booking = newBooking("b-1", 7);
        Invoice inv = newInvoice("inv-1", booking, 1);
        inv.setCollectionFlow(InvoiceCollectionFlow.PRE_PROCEDURE);
        stubCancelPath(inv, booking);
        when(accountRepository.findById(CASHIER)).thenReturn(Optional.of(cashierAccount));

        invoiceService.cancelPendingInvoice("inv-1", CASHIER, null);

        assertThat(booking.getBookingStatus()).isEqualTo(3);
        verify(queueCommandService).resumeAfterPayment(eq(booking), any());
        ArgumentCaptor<BookingStatusHistory> hist = ArgumentCaptor.forClass(BookingStatusHistory.class);
        verify(bookingStatusHistoryRepository).save(hist.capture());
        assertThat(hist.getValue().getOldStatus()).isEqualTo(7);
        assertThat(hist.getValue().getNewStatus()).isEqualTo(3);
        verify(bookingSsePublisher).publishArrivalsChanged("b-1", 3, STAFF);
    }

    @Test
    @DisplayName("F3.5 cancelPendingInvoice thu ngân không tồn tại thì báo NotFound")
    void cancelPending_cashierMissing_notFound() {
        Booking booking = newBooking("b-1", 3);
        Invoice inv = newInvoice("inv-1", booking, 1);
        stubCancelPath(inv, booking);
        when(accountRepository.findById(CASHIER)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> invoiceService.cancelPendingInvoice("inv-1", CASHIER, null))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    @DisplayName("F3.6 cancelPendingInvoice replay cùng khóa thì trả hóa đơn hiện có, không đổi gì")
    void cancelPending_replay_returnsExisting() {
        Booking booking = newBooking("b-1", 3);
        Invoice inv = newInvoice("inv-1", booking, 1);
        when(invoiceRepository.findById("inv-1")).thenReturn(Optional.of(inv));
        when(bookingRepository.findByIdWithLock("b-1")).thenReturn(Optional.of(booking));
        when(invoiceRepository.findByIdForPaymentCompletion("inv-1")).thenReturn(Optional.of(inv));
        when(idempotencyService.begin(any(), any(), any(), any()))
                .thenReturn(new IdempotencyService.IdempotencyDecision(null, true));

        InvoiceResponse resp = invoiceService.cancelPendingInvoice("inv-1", CASHIER, "key-1");

        assertThat(resp.getInvoiceId()).isEqualTo("inv-1");
        verify(invoiceRepository, never()).save(any());
    }

    /* ═══════════════ Phân loại hóa đơn cũ ═══════════════ */

    private Invoice legacyInvoice(int status, InvoiceCollectionFlow flow) {
        Booking booking = newBooking("b-1", 7);
        Invoice inv = newInvoice("inv-1", booking, status);
        inv.setCollectionFlow(flow);
        when(bookingRepository.findByIdWithLock("b-1")).thenReturn(Optional.of(booking));
        when(invoiceRepository.findMainByBookingIdWithLock("b-1")).thenReturn(Optional.of(inv));
        idempotencyFresh();
        return inv;
    }

    @Test
    @DisplayName("F4.1 classifyLegacyPendingInvoice hóa đơn PENDING cũ đang chờ thu thì gắn luồng thu")
    void classifyLegacy_happy_setsFlow() {
        legacyInvoice(1, null);

        InvoiceResponse resp = invoiceService.classifyLegacyPendingInvoice("b-1", STAFF,
                InvoiceCollectionFlow.POST_EXAM, null);

        assertThat(resp.getCollectionFlow()).isEqualTo(InvoiceCollectionFlow.POST_EXAM);
        verify(invoiceRepository).save(any(Invoice.class));
    }

    @Test
    @DisplayName("F4.2 classifyLegacyPendingInvoice chọn SCHEDULE_ONLY thì từ chối")
    void classifyLegacy_scheduleOnly_conflict() {
        legacyInvoice(1, null);

        assertThatThrownBy(() -> invoiceService.classifyLegacyPendingInvoice("b-1", STAFF,
                InvoiceCollectionFlow.SCHEDULE_ONLY, null))
                .isInstanceOf(ConflictException.class);
    }

    @Test
    @DisplayName("F4.3 classifyLegacyPendingInvoice hóa đơn đã có luồng thu thì không phân loại lại")
    void classifyLegacy_alreadyClassified_conflict() {
        legacyInvoice(1, InvoiceCollectionFlow.PRE_PROCEDURE);

        assertThatThrownBy(() -> invoiceService.classifyLegacyPendingInvoice("b-1", STAFF,
                InvoiceCollectionFlow.POST_EXAM, null))
                .isInstanceOf(ConflictException.class);
    }

    @Test
    @DisplayName("F4.4 classifyLegacyPendingInvoice replay cùng khóa thì trả về ngay, không lưu lại")
    void classifyLegacy_replay_noSave() {
        Booking booking = newBooking("b-1", 7);
        Invoice inv = newInvoice("inv-1", booking, 1);
        when(bookingRepository.findByIdWithLock("b-1")).thenReturn(Optional.of(booking));
        when(invoiceRepository.findMainByBookingIdWithLock("b-1")).thenReturn(Optional.of(inv));
        when(idempotencyService.begin(any(), any(), any(), any()))
                .thenReturn(new IdempotencyService.IdempotencyDecision(null, true));

        invoiceService.classifyLegacyPendingInvoice("b-1", STAFF, InvoiceCollectionFlow.POST_EXAM, "key-1");

        verify(invoiceRepository, never()).save(any());
    }

    /* ═══════════════ Tạo hóa đơn từ phiếu chỉ định ═══════════════ */

    private ServiceOrder order(int status, InvoiceCollectionFlow flow, Booking booking) {
        ServiceOrder order = new ServiceOrder();
        order.setServiceOrderId("so-1");
        order.setBooking(booking);
        order.setStatus(status);
        order.setCollectionFlow(flow);
        ServiceOrderItem soi = new ServiceOrderItem();
        soi.setServiceOrderItemId("soi-1");
        soi.setDescription("Trám răng");
        soi.setEstimatedPrice(new BigDecimal("100000"));
        soi.setQuantity(2);
        order.getItems().add(soi);
        when(serviceOrderRepository.findById("so-1")).thenReturn(Optional.of(order));
        return order;
    }

    private CreateInvoiceFromServiceOrderRequest orderRequest(BigDecimal discount) {
        CreateInvoiceFromServiceOrderRequest req = new CreateInvoiceFromServiceOrderRequest();
        req.setServiceOrderId("so-1");
        req.setDiscountAmount(discount);
        return req;
    }

    @Test
    @DisplayName("F5.1 createInvoiceFromServiceOrder thu ngân không tồn tại thì báo NotFound")
    void fromOrder_cashierMissing_notFound() {
        Booking booking = newBooking("b-1", 3);
        order(1, InvoiceCollectionFlow.POST_EXAM, booking);
        when(accountRepository.findById(CASHIER)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> invoiceService.createInvoiceFromServiceOrder(orderRequest(null), CASHIER))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    @DisplayName("F5.2 createInvoiceFromServiceOrder phiếu không ở SENT thì từ chối")
    void fromOrder_notSent_rejected() {
        Booking booking = newBooking("b-1", 3);
        order(0, InvoiceCollectionFlow.POST_EXAM, booking);
        when(accountRepository.findById(CASHIER)).thenReturn(Optional.of(cashierAccount));

        assertThatThrownBy(() -> invoiceService.createInvoiceFromServiceOrder(orderRequest(null), CASHIER))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("F5.3 createInvoiceFromServiceOrder phiếu không có khoản thu thì từ chối")
    void fromOrder_noItems_rejected() {
        Booking booking = newBooking("b-1", 3);
        ServiceOrder order = order(1, InvoiceCollectionFlow.POST_EXAM, booking);
        order.getItems().clear();
        when(accountRepository.findById(CASHIER)).thenReturn(Optional.of(cashierAccount));

        assertThatThrownBy(() -> invoiceService.createInvoiceFromServiceOrder(orderRequest(null), CASHIER))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("F5.4 createInvoiceFromServiceOrder booking đã có hóa đơn thì báo xung đột, không tạo trùng")
    void fromOrder_bookingAlreadyInvoiced_conflict() {
        Booking booking = newBooking("b-1", 3);
        order(1, InvoiceCollectionFlow.POST_EXAM, booking);
        when(accountRepository.findById(CASHIER)).thenReturn(Optional.of(cashierAccount));
        when(bookingRepository.findByIdWithLock("b-1")).thenReturn(Optional.of(booking));
        when(invoiceRepository.findActiveByBookingId("b-1")).thenReturn(Optional.of(newInvoice("inv-0", booking, 1)));

        assertThatThrownBy(() -> invoiceService.createInvoiceFromServiceOrder(orderRequest(null), CASHIER))
                .isInstanceOf(ConflictException.class);
        verify(invoiceRepository, never()).save(any());
    }

    @Test
    @DisplayName("F5.5 createInvoiceFromServiceOrder bác sĩ chưa chọn thời điểm thu thì báo xung đột")
    void fromOrder_flowNotChosen_conflict() {
        Booking booking = newBooking("b-1", 3);
        order(1, null, booking);
        when(accountRepository.findById(CASHIER)).thenReturn(Optional.of(cashierAccount));
        when(bookingRepository.findByIdWithLock("b-1")).thenReturn(Optional.of(booking));

        assertThatThrownBy(() -> invoiceService.createInvoiceFromServiceOrder(orderRequest(null), CASHIER))
                .isInstanceOf(ConflictException.class);
    }

    @Test
    @DisplayName("F5.6 createInvoiceFromServiceOrder ca không còn đang khám thì báo xung đột")
    void fromOrder_bookingNotInProgress_conflict() {
        Booking booking = newBooking("b-1", 7);
        order(1, InvoiceCollectionFlow.POST_EXAM, booking);
        when(accountRepository.findById(CASHIER)).thenReturn(Optional.of(cashierAccount));
        when(bookingRepository.findByIdWithLock("b-1")).thenReturn(Optional.of(booking));

        assertThatThrownBy(() -> invoiceService.createInvoiceFromServiceOrder(orderRequest(null), CASHIER))
                .isInstanceOf(ConflictException.class);
    }

    @Test
    @DisplayName("F5.7 createInvoiceFromServiceOrder thu trước thủ thuật: thu ngân đổi giá, tính tổng, đưa ca về chờ thu")
    void fromOrder_preProcedure_overridePriceAndWaiting() {
        Booking booking = newBooking("b-1", 3);
        ServiceOrder order = order(1, InvoiceCollectionFlow.PRE_PROCEDURE, booking);
        when(accountRepository.findById(CASHIER)).thenReturn(Optional.of(cashierAccount));
        when(bookingRepository.findByIdWithLock("b-1")).thenReturn(Optional.of(booking));
        when(invoiceRepository.findActiveByBookingId("b-1")).thenReturn(Optional.empty());

        CreateInvoiceFromServiceOrderRequest req = orderRequest(null);
        CreateInvoiceFromServiceOrderRequest.ItemOverride ov = new CreateInvoiceFromServiceOrderRequest.ItemOverride();
        ov.setServiceOrderItemId("soi-1");
        ov.setUnitPrice(new BigDecimal("150000"));
        req.setItemOverrides(List.of(ov));

        InvoiceResponse resp = invoiceService.createInvoiceFromServiceOrder(req, CASHIER);

        assertThat(resp.getStatus()).isEqualTo(1);
        assertThat(resp.getTotalAmount()).isEqualByComparingTo("300000");
        assertThat(resp.getFinalAmount()).isEqualByComparingTo("300000");
        assertThat(resp.getItems().get(0).getUnitPrice()).isEqualByComparingTo("150000");
        assertThat(order.getStatus()).isEqualTo(2);
        assertThat(booking.getBookingStatus()).isEqualTo(7);
        verify(queueCommandService).pauseForPayment(eq(booking), any());
        verify(bookingSsePublisher).publishArrivalsChanged("b-1", 7, STAFF);
    }

    @Test
    @DisplayName("F5.8 createInvoiceFromServiceOrder giảm giá lớn hơn tổng thì thành tiền bằng 0, không chuyển trạng thái ca")
    void fromOrder_discountOverTotal_finalZero() {
        Booking booking = newBooking("b-1", 3);
        order(1, InvoiceCollectionFlow.POST_EXAM, booking);
        when(accountRepository.findById(CASHIER)).thenReturn(Optional.of(cashierAccount));
        when(bookingRepository.findByIdWithLock("b-1")).thenReturn(Optional.of(booking));
        when(invoiceRepository.findActiveByBookingId("b-1")).thenReturn(Optional.empty());

        InvoiceResponse resp = invoiceService.createInvoiceFromServiceOrder(
                orderRequest(new BigDecimal("500000")), CASHIER);

        assertThat(resp.getTotalAmount()).isEqualByComparingTo("200000");
        assertThat(resp.getFinalAmount()).isEqualByComparingTo("0");
        verify(queueCommandService, never()).pauseForPayment(any(), any());
        assertThat(booking.getBookingStatus()).isEqualTo(3);
    }

    /* ═══════════════ Tạo hóa đơn từ kỳ thanh toán ═══════════════ */

    private PaymentSchedule schedule(Integer status, PatientProfile profile) {
        TreatmentPlan plan = new TreatmentPlan();
        plan.setPatientProfile(profile);
        PaymentSchedule ps = new PaymentSchedule();
        ps.setPaymentScheduleId("ps-1");
        ps.setStatus(status);
        ps.setAmount(new BigDecimal("1500000"));
        ps.setSessionLabel("Đợt 1");
        ps.setTreatmentPlan(plan);
        when(paymentScheduleRepository.findById("ps-1")).thenReturn(Optional.of(ps));
        return ps;
    }

    private PatientProfile profile() {
        PatientProfile p = new PatientProfile();
        p.setPatientProfileId("profile-001");
        return p;
    }

    @Test
    @DisplayName("F6.1 createInvoiceFromPaymentSchedule kỳ đã thu thì từ chối thu lại")
    void fromSchedule_alreadyPaid_rejected() {
        schedule(1, profile());

        assertThatThrownBy(() -> invoiceService.createInvoiceFromPaymentSchedule("ps-1",
                PaymentMethod.OFFLINE.ordinal(), CASHIER))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("F6.2 createInvoiceFromPaymentSchedule bệnh nhân không có booking nào thì báo NotFound")
    void fromSchedule_noBooking_notFound() {
        schedule(0, profile());

        assertThatThrownBy(() -> invoiceService.createInvoiceFromPaymentSchedule("ps-1",
                PaymentMethod.OFFLINE.ordinal(), CASHIER))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    @DisplayName("F6.3 createInvoiceFromPaymentSchedule booking đã có hóa đơn đang hiệu lực thì báo xung đột")
    void fromSchedule_bookingAlreadyInvoiced_conflict() {
        schedule(0, profile());
        Booking booking = newBooking("b-1", 3);
        when(bookingRepository.findFirstByPatientProfile_PatientProfileIdAndBookingStatusInOrderByCreatedAtDesc(
                eq("profile-001"), anyList())).thenReturn(Optional.of(booking));
        when(invoiceRepository.findActiveByBookingId("b-1")).thenReturn(Optional.of(newInvoice("inv-0", booking, 1)));

        assertThatThrownBy(() -> invoiceService.createInvoiceFromPaymentSchedule("ps-1",
                PaymentMethod.OFFLINE.ordinal(), CASHIER))
                .isInstanceOf(ConflictException.class);
    }

    @Test
    @DisplayName("F6.4 createInvoiceFromPaymentSchedule thu qua VNPay tại quầy thì từ chối")
    void fromSchedule_notOffline_rejected() {
        schedule(0, profile());
        Booking booking = newBooking("b-1", 3);
        when(bookingRepository.findFirstByPatientProfile_PatientProfileIdAndBookingStatusInOrderByCreatedAtDesc(
                eq("profile-001"), anyList())).thenReturn(Optional.of(booking));
        when(invoiceRepository.findActiveByBookingId("b-1")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> invoiceService.createInvoiceFromPaymentSchedule("ps-1",
                PaymentMethod.VNPAY.ordinal(), CASHIER))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("F6.5 createInvoiceFromPaymentSchedule thu OFFLINE: tạo hóa đơn một dòng theo kỳ rồi hoàn tất")
    void fromSchedule_offline_createsAndCompletes() {
        PaymentSchedule ps = schedule(0, profile());
        Booking booking = newBooking("b-1", 3);
        when(bookingRepository.findFirstByPatientProfile_PatientProfileIdAndBookingStatusInOrderByCreatedAtDesc(
                eq("profile-001"), anyList())).thenReturn(Optional.of(booking));
        when(invoiceRepository.findActiveByBookingId("b-1")).thenReturn(Optional.empty());
        Invoice done = newInvoice("inv-9", booking, 2);
        when(paymentCompletionService.completeOffline(anyString(), eq(CASHIER))).thenReturn(done);

        InvoiceResponse resp = invoiceService.createInvoiceFromPaymentSchedule("ps-1",
                PaymentMethod.OFFLINE.ordinal(), CASHIER);

        ArgumentCaptor<Invoice> saved = ArgumentCaptor.forClass(Invoice.class);
        verify(invoiceRepository).save(saved.capture());
        assertThat(saved.getValue().getPaymentSchedule()).isSameAs(ps);
        assertThat(saved.getValue().getCollectionFlow()).isEqualTo(InvoiceCollectionFlow.SCHEDULE_ONLY);
        assertThat(saved.getValue().getFinalAmount()).isEqualByComparingTo("1500000");
        assertThat(saved.getValue().getItems()).hasSize(1);
        assertThat(saved.getValue().getItems().get(0).getDescription()).isEqualTo("Đợt 1");
        assertThat(resp.getInvoiceId()).isEqualTo("inv-9");
    }

    /* ═══════════════ Xuất PDF hóa đơn ═══════════════ */

    private Invoice pdfInvoice(String id, Booking booking, int status) {
        Invoice inv = newInvoice(id, booking, status);
        inv.getItems().add(item("Trám răng", "100000", 2));
        inv.setFinalAmount(new BigDecimal("200000"));
        inv.setTotalAmount(new BigDecimal("200000"));
        return inv;
    }

    @Test
    @DisplayName("F7.1 exportInvoicePdfForAdmin hóa đơn không tồn tại thì báo NotFound")
    void pdfAdmin_missing_notFound() {
        when(invoiceRepository.findById("inv-x")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> invoiceService.exportInvoicePdfForAdmin("inv-x"))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    @DisplayName("F7.2 exportInvoicePdfForAdmin sinh được file PDF hợp lệ có dấu tiếng Việt")
    void pdfAdmin_producesPdf() {
        Booking booking = newBooking("b-1", 3);
        when(invoiceRepository.findById("inv-1")).thenReturn(Optional.of(pdfInvoice("inv-1", booking, 1)));

        byte[] pdf = invoiceService.exportInvoicePdfForAdmin("inv-1");

        assertThat(pdf).isNotEmpty();
        assertThat(new String(pdf, 0, 4)).isEqualTo("%PDF");
    }

    @Test
    @DisplayName("F7.3 exportInvoicePdf hóa đơn chưa chốt (DRAFT) thì từ chối xuất")
    void pdfDoctor_draft_rejected() {
        Booking booking = newBooking("b-1", 3);
        when(invoiceRepository.findById("inv-1")).thenReturn(Optional.of(pdfInvoice("inv-1", booking, 0)));

        assertThatThrownBy(() -> invoiceService.exportInvoicePdf("inv-1", STAFF))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("F7.4 exportInvoicePdf bác sĩ không phụ trách thì từ chối quyền")
    void pdfDoctor_notOwner_denied() {
        Booking booking = newBooking("b-1", 3);
        when(invoiceRepository.findById("inv-1")).thenReturn(Optional.of(pdfInvoice("inv-1", booking, 1)));

        assertThatThrownBy(() -> invoiceService.exportInvoicePdf("inv-1", "staff-999"))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    @DisplayName("F7.5 exportInvoicePdf hóa đơn đã chốt và đúng bác sĩ thì xuất được PDF")
    void pdfDoctor_confirmed_producesPdf() {
        Booking booking = newBooking("b-1", 3);
        when(invoiceRepository.findById("inv-1")).thenReturn(Optional.of(pdfInvoice("inv-1", booking, 1)));

        byte[] pdf = invoiceService.exportInvoicePdf("inv-1", STAFF);

        assertThat(new String(pdf, 0, 4)).isEqualTo("%PDF");
    }
}
