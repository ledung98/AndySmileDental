package com.andysmiledental.api.payment.service;

import jakarta.persistence.EntityManager;
import com.andysmiledental.api.constant.InvoiceCollectionFlow;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.DoctorSchedule;
import com.andysmiledental.api.entity.Invoice;
import com.andysmiledental.api.entity.PatientProfile;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.payment.service.impl.PaymentCompletionServiceImpl;
import com.andysmiledental.api.repository.AccountRepository;
import com.andysmiledental.api.repository.BookingRepository;
import com.andysmiledental.api.repository.BookingStatusHistoryRepository;
import com.andysmiledental.api.repository.InvoiceRepository;
import com.andysmiledental.api.repository.PaymentScheduleRepository;
import com.andysmiledental.api.repository.PaymentTransactionRepository;
import com.andysmiledental.api.repository.TreatmentPlanRepository;
import com.andysmiledental.api.repository.TreatmentSessionRepository;
import com.andysmiledental.api.service.interfaces.shared.INotificationService;
import com.andysmiledental.api.service.impl.shared.QueueCommandService;
import com.andysmiledental.api.sse.BookingSsePublisher;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;
import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PaymentCompletionServiceTest {

    @Mock InvoiceRepository invoiceRepository;
    @Mock AccountRepository accountRepository;
    @Mock BookingRepository bookingRepository;
    @Mock PaymentScheduleRepository paymentScheduleRepository;
    @Mock PaymentTransactionRepository paymentTransactionRepository;
    @Mock TreatmentSessionRepository treatmentSessionRepository;
    @Mock TreatmentPlanRepository treatmentPlanRepository;
    @Mock INotificationService notificationService;
    @Mock BookingStatusHistoryRepository bookingStatusHistoryRepository;
    @Mock QueueCommandService queueCommandService;
    @Mock BookingSsePublisher bookingSsePublisher;

    // Service đọc lại hóa đơn sau khi khóa (DEF-02)
    @Mock EntityManager entityManager;

    @InjectMocks PaymentCompletionServiceImpl paymentCompletionService;

    // Tạo Invoice dùng chung cho các kịch bản hoàn tất thanh toán.
    private Invoice buildInvoice(int status, boolean hasPatientAccount) {
        Account patientAccount = hasPatientAccount ? Account.builder().accountId("patient-account").build() : null;
        PatientProfile patientProfile = PatientProfile.builder().account(patientAccount).build();
        Booking booking = Booking.builder()
                .bookingId("booking-001")
                .bookingCode("BOOKING-001")
                .bookingStatus(7)
                .clinicalCompletedAt(LocalDateTime.now())
                .paymentStatus(0)
                .patientProfile(patientProfile)
                .doctorSchedule(DoctorSchedule.builder()
                        .doctor(Staff.builder().staffId("doctor-001").build()).build())
                .build();
        return Invoice.builder()
                .invoiceId("invoice-001")
                .booking(booking)
                .status(status)
                .collectionFlow(InvoiceCollectionFlow.POST_EXAM)
                .build();
    }

    @Test
    void completeOffline_pending_updatesInvoiceBookingAndNotification() {
        Invoice invoice = buildInvoice(1, true);
        Account cashier = Account.builder().accountId("cashier-001").build();
        when(accountRepository.findById("cashier-001")).thenReturn(Optional.of(cashier));
        when(invoiceRepository.findById("invoice-001")).thenReturn(Optional.of(invoice));
        when(bookingRepository.findByIdWithLock("booking-001"))
                .thenReturn(Optional.of(invoice.getBooking()));
        when(invoiceRepository.findByIdForPaymentCompletion("invoice-001")).thenReturn(Optional.of(invoice));

        Invoice result = paymentCompletionService.completeOffline("invoice-001", "cashier-001");

        assertThat(result.getStatus()).isEqualTo(2);
        assertThat(result.getPaymentMethod()).isZero();
        assertThat(result.getPaidByAccount()).isSameAs(cashier);
        assertThat(result.getPaidAt()).isNotNull();
        assertThat(result.getBooking().getBookingStatus()).isEqualTo(4);
        assertThat(result.getBooking().getPaymentStatus()).isEqualTo(1);
        verify(notificationService).createNotification(
                eq("patient-account"), any(), any(), eq(2), eq("booking-001"));
    }

    @Test
    void completeOffline_nonPending_throwsAndDoesNotUpdate() {
        Invoice invoice = buildInvoice(0, true);
        Account cashier = Account.builder().accountId("cashier-001").build();
        when(accountRepository.findById("cashier-001")).thenReturn(Optional.of(cashier));
        when(invoiceRepository.findById("invoice-001")).thenReturn(Optional.of(invoice));
        when(bookingRepository.findByIdWithLock("booking-001"))
                .thenReturn(Optional.of(invoice.getBooking()));
        when(invoiceRepository.findByIdForPaymentCompletion("invoice-001")).thenReturn(Optional.of(invoice));

        assertThatThrownBy(() -> paymentCompletionService.completeOffline("invoice-001", "cashier-001"))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("PENDING");
        verify(invoiceRepository, never()).save(any());
        verify(bookingRepository, never()).save(any());
        verify(notificationService, never()).createNotification(any(), any(), any(), anyInt(), any());
    }

    @Test
    void completeOffline_alreadyPaid_isIdempotentAndDoesNotNotifyAgain() {
        Invoice invoice = buildInvoice(2, true);
        Account cashier = Account.builder().accountId("cashier-001").build();
        when(accountRepository.findById("cashier-001")).thenReturn(Optional.of(cashier));
        when(invoiceRepository.findById("invoice-001")).thenReturn(Optional.of(invoice));
        when(bookingRepository.findByIdWithLock("booking-001"))
                .thenReturn(Optional.of(invoice.getBooking()));
        when(invoiceRepository.findByIdForPaymentCompletion("invoice-001")).thenReturn(Optional.of(invoice));

        Invoice result = paymentCompletionService.completeOffline("invoice-001", "cashier-001");

        assertThat(result).isSameAs(invoice);
        verify(invoiceRepository, never()).save(any());
        verify(bookingRepository, never()).save(any());
        verify(notificationService, never()).createNotification(any(), any(), any(), anyInt(), any());
    }

    @Test
    void completeOffline_preProcedure_returnsBookingToDoctorWithoutCompletingVisit() {
        Invoice invoice = buildInvoice(1, true);
        invoice.setCollectionFlow(InvoiceCollectionFlow.PRE_PROCEDURE);
        invoice.getBooking().setClinicalCompletedAt(null);
        Account cashier = Account.builder().accountId("cashier-001").build();
        when(accountRepository.findById("cashier-001")).thenReturn(Optional.of(cashier));
        when(invoiceRepository.findById("invoice-001")).thenReturn(Optional.of(invoice));
        when(bookingRepository.findByIdWithLock("booking-001"))
                .thenReturn(Optional.of(invoice.getBooking()));
        when(invoiceRepository.findByIdForPaymentCompletion("invoice-001")).thenReturn(Optional.of(invoice));

        paymentCompletionService.completeOffline("invoice-001", "cashier-001");

        assertThat(invoice.getBooking().getBookingStatus()).isEqualTo(3);
        assertThat(invoice.getBooking().getCompletedAt()).isNull();
        verify(queueCommandService).resumeAfterPayment(eq(invoice.getBooking()), any());
    }

    @Test
    void completeOffline_postExamBeforeDoctorCompletionIsRejected() {
        Invoice invoice = buildInvoice(1, true);
        invoice.getBooking().setClinicalCompletedAt(null);
        Account cashier = Account.builder().accountId("cashier-001").build();
        when(accountRepository.findById("cashier-001")).thenReturn(Optional.of(cashier));
        when(invoiceRepository.findById("invoice-001")).thenReturn(Optional.of(invoice));
        when(bookingRepository.findByIdWithLock("booking-001"))
                .thenReturn(Optional.of(invoice.getBooking()));
        when(invoiceRepository.findByIdForPaymentCompletion("invoice-001"))
                .thenReturn(Optional.of(invoice));

        assertThatThrownBy(() -> paymentCompletionService.completeOffline("invoice-001", "cashier-001"))
                .isInstanceOf(ConflictException.class);
        assertThat(invoice.getStatus()).isEqualTo(1);
        verify(bookingRepository, never()).save(any());
    }

    @Test
    void completeVnPay_preProcedureReturnsBookingToDoctor() {
        Invoice invoice = buildInvoice(1, true);
        invoice.setCollectionFlow(InvoiceCollectionFlow.PRE_PROCEDURE);
        invoice.getBooking().setClinicalCompletedAt(null);
        when(invoiceRepository.findById("invoice-001")).thenReturn(Optional.of(invoice));
        when(bookingRepository.findByIdWithLock("booking-001"))
                .thenReturn(Optional.of(invoice.getBooking()));
        when(invoiceRepository.findByIdForPaymentCompletion("invoice-001")).thenReturn(Optional.of(invoice));

        paymentCompletionService.completeVnPay("invoice-001");

        assertThat(invoice.getPaymentMethod()).isEqualTo(1);
        assertThat(invoice.getPaidByAccount()).isNull();
        assertThat(invoice.getBooking().getPaymentMethod()).isEqualTo(1);
        assertThat(invoice.getBooking().getBookingStatus()).isEqualTo(3);
    }

    @Test
    void def02_secondCashierSeesCommittedPaidStateAndDoesNotCompleteAgain() {
        // Thu ngân thứ hai nạp hóa đơn lúc còn PENDING rồi chờ khóa booking; thu ngân thứ nhất đã thu xong
        Invoice invoice = buildInvoice(1, true);
        Account cashier = Account.builder().accountId("cashier-002").build();
        when(accountRepository.findById("cashier-002")).thenReturn(Optional.of(cashier));
        when(invoiceRepository.findById("invoice-001")).thenReturn(Optional.of(invoice));
        when(bookingRepository.findByIdWithLock("booking-001"))
                .thenReturn(Optional.of(invoice.getBooking()));
        when(invoiceRepository.findByIdForPaymentCompletion("invoice-001")).thenReturn(Optional.of(invoice));
        doAnswer(inv -> {
            invoice.setStatus(2);
            return null;
        }).when(entityManager).refresh(invoice);

        Invoice result = paymentCompletionService.completeOffline("invoice-001", "cashier-002");

        assertThat(result.getStatus()).isEqualTo(2);
        assertThat(result.getPaidByAccount()).isNull();
        verify(invoiceRepository, never()).save(any());
        verify(notificationService, never()).createNotification(any(), any(), any(), anyInt(), any());
    }
}
