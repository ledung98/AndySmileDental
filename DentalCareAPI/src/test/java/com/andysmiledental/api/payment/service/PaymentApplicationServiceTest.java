package com.andysmiledental.api.payment.service;

import com.andysmiledental.api.constant.InvoiceCollectionFlow;
import com.andysmiledental.api.constant.PaymentTransactionStatus;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.Invoice;
import com.andysmiledental.api.entity.PatientProfile;
import com.andysmiledental.api.entity.PaymentTransaction;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.payment.gateway.PaymentGatewayClient;
import com.andysmiledental.api.payment.service.impl.PaymentApplicationServiceImpl;
import com.andysmiledental.api.repository.InvoiceRepository;
import com.andysmiledental.api.repository.PaymentTransactionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PaymentApplicationServiceTest {

    @Mock InvoiceRepository invoiceRepository;
    @Mock PaymentTransactionRepository transactionRepository;
    @Mock PaymentGatewayClient gatewayClient;

    private PaymentApplicationServiceImpl service;
    private Invoice invoice;

    @BeforeEach
    void setUp() {
        service = new PaymentApplicationServiceImpl(invoiceRepository, transactionRepository, gatewayClient);
        ReflectionTestUtils.setField(service, "expiryMinutes", 15);
        invoice = Invoice.builder().invoiceId("INV-1").status(1)
                .collectionFlow(InvoiceCollectionFlow.PRE_PROCEDURE)
                .finalAmount(new BigDecimal("120000.00"))
                .booking(Booking.builder().bookingStatus(7)
                        .patientProfile(PatientProfile.builder()
                                .account(Account.builder().accountId("owner").build()).build()).build())
                .build();
    }

    @Test
    void anotherPatientCannotCreatePaymentForInvoice() {
        when(invoiceRepository.findByIdForPaymentCompletion("INV-1")).thenReturn(Optional.of(invoice));

        assertThatThrownBy(() -> service.start("INV-1", "stranger", false, "127.0.0.1"))
                .isInstanceOf(AccessDeniedException.class);
        verify(transactionRepository, never()).saveAndFlush(any());
    }

    @Test
    void paidInvoiceCannotStartAnotherPayment() {
        invoice.setStatus(2);
        when(invoiceRepository.findByIdForPaymentCompletion("INV-1")).thenReturn(Optional.of(invoice));

        assertThatThrownBy(() -> service.start("INV-1", "owner", false, "127.0.0.1"))
                .isInstanceOf(ConflictException.class);
        verify(transactionRepository, never()).saveAndFlush(any());
    }

    @Test
    void repeatedStartReusesPendingAttemptAndDoesNotDuplicateCharge() {
        PaymentTransaction attempt = PaymentTransaction.builder().invoice(invoice)
                .paymentTransactionId("TX-1").requestReference("REF-1")
                .amount(new BigDecimal("120000.00"))
                .status(PaymentTransactionStatus.PENDING)
                .expiresAt(LocalDateTime.now().plusMinutes(10)).build();
        when(invoiceRepository.findByIdForPaymentCompletion("INV-1")).thenReturn(Optional.of(invoice));
        when(transactionRepository.findByInvoice_InvoiceIdOrderByCreatedAtDesc("INV-1"))
                .thenReturn(List.of(attempt));
        when(gatewayClient.createPaymentUrl(attempt, "127.0.0.1")).thenReturn("https://sandbox.example/pay");

        var result = service.start("INV-1", "owner", false, "127.0.0.1");

        assertThat(result.requestReference()).isEqualTo("REF-1");
        verify(transactionRepository, never()).saveAndFlush(any());
    }
}
