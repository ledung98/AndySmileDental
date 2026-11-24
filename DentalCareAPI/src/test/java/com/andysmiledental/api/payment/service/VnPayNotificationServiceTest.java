package com.andysmiledental.api.payment.service;

import com.andysmiledental.api.constant.PaymentTransactionStatus;
import com.andysmiledental.api.constant.PaymentGateway;
import com.andysmiledental.api.entity.Invoice;
import com.andysmiledental.api.entity.PaymentTransaction;
import com.andysmiledental.api.payment.dto.request.VnPayCallbackData;
import com.andysmiledental.api.payment.gateway.PaymentGatewayClient;
import com.andysmiledental.api.payment.gateway.vnpay.VnPayProperties;
import com.andysmiledental.api.repository.PaymentTransactionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class VnPayNotificationServiceTest {

    @Mock PaymentGatewayClient gatewayClient;
    @Mock PaymentTransactionRepository repository;
    @Mock PaymentCompletionService completionService;

    private VnPayNotificationService service;
    private Map<String, String> parameters;
    private PaymentTransaction attempt;

    @BeforeEach
    void setUp() {
        var properties = new VnPayProperties("2.1.0", "pay", "TESTCODE", "fake-secret",
                "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html", "", "", "");
        service = new VnPayNotificationService(gatewayClient, properties, repository, completionService);
        parameters = new HashMap<>();
        parameters.put("vnp_TmnCode", "TESTCODE");
        parameters.put("vnp_OrderInfo", "Thanh toan hoa don INV-1");
        Invoice invoice = Invoice.builder().invoiceId("INV-1")
                .finalAmount(new BigDecimal("100000.00")).status(1).build();
        attempt = PaymentTransaction.builder().invoice(invoice)
                .gateway(PaymentGateway.VNPAY)
                .requestReference("REF-1").amount(new BigDecimal("100000.00"))
                .currency("VND").orderInfo("Thanh toan hoa don INV-1")
                .status(PaymentTransactionStatus.PENDING).build();
    }

    @Test
    void invalidSignatureNeverLoadsOrMutatesTransaction() {
        when(gatewayClient.verifyCallback(parameters)).thenReturn(false);

        assertThat(service.process(parameters).code()).isEqualTo("97");
        verify(repository, never()).findByRequestReferenceForUpdate(any());
        verify(completionService, never()).completeVnPay(any());
    }

    @Test
    void mismatchedAmountNeverCompletesInvoice() {
        stubValidCallback(new BigDecimal("200000.00"));

        assertThat(service.process(parameters).code()).isEqualTo("04");
        assertThat(attempt.getStatus()).isEqualTo(PaymentTransactionStatus.PENDING);
        verify(completionService, never()).completeVnPay(any());
    }

    @Test
    void validIpnCompletesOnceAndDuplicateIsIgnored() {
        stubValidCallback(new BigDecimal("100000.00"));

        assertThat(service.process(parameters).code()).isEqualTo("00");
        assertThat(attempt.getStatus()).isEqualTo(PaymentTransactionStatus.SUCCESS);
        assertThat(attempt.getPaidAt()).isNotNull();
        assertThat(service.process(parameters).code()).isEqualTo("02");
        verify(completionService).completeVnPay("INV-1");
    }

    @Test
    void paidInvoiceCannotBeCompletedAgainByLateIpn() {
        stubValidCallback(new BigDecimal("100000.00"));
        attempt.getInvoice().setStatus(2);

        assertThat(service.process(parameters).code()).isEqualTo("02");
        assertThat(attempt.getStatus()).isEqualTo(PaymentTransactionStatus.PENDING);
        verify(completionService, never()).completeVnPay(any());
    }

    // Mô phỏng callback đã xác minh chữ ký, chỉ thay amount để kiểm tra chống ghi nhận sai tiền.
    private void stubValidCallback(BigDecimal amount) {
        when(gatewayClient.verifyCallback(parameters)).thenReturn(true);
        when(gatewayClient.parseCallback(parameters)).thenReturn(
                new VnPayCallbackData("REF-1", "GATEWAY-1", amount, "NCB", "00", "00", null));
        when(repository.findByRequestReferenceForUpdate("REF-1")).thenReturn(Optional.of(attempt));
    }
}
