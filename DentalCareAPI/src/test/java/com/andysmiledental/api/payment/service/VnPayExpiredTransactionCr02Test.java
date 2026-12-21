package com.andysmiledental.api.payment.service;

import com.andysmiledental.api.constant.PaymentGateway;
import com.andysmiledental.api.constant.PaymentTransactionStatus;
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
import java.time.LocalDateTime;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * NT-05 phần JUnit, QA-02 TC-VNP-005 (CR-02, BR-21).
 * Đặc tả cũ: VNPay báo thành công cho giao dịch đã hết hạn thì không ghi nhận, chuyển đối soát thủ công.
 * Quyết định nghiệp vụ của người dùng ngày 20/12/2026: khách đã trả tiền thì ghi nhận hóa đơn đã thanh toán,
 * kể cả khi phiên thanh toán VNPay đã quá hạn (DEF-08 Rejected). Hành vi hiện tại của code là hành vi đúng.
 */
@ExtendWith(MockitoExtension.class)
class VnPayExpiredTransactionCr02Test {

    @Mock PaymentGatewayClient gatewayClient;
    @Mock PaymentTransactionRepository repository;
    @Mock PaymentCompletionService completionService;

    VnPayNotificationService service;
    PaymentTransaction attempt;
    Map<String, String> parameters = Map.of("vnp_TmnCode", "TESTCODE", "vnp_OrderInfo", "Thanh toan hoa don INV-1");

    @BeforeEach
    void setUp() {
        var properties = new VnPayProperties("2.1.0", "pay", "TESTCODE", "fake-secret",
                "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html", "", "", "");
        service = new VnPayNotificationService(gatewayClient, properties, repository, completionService);
        Invoice invoice = Invoice.builder().invoiceId("INV-1").finalAmount(new BigDecimal("100000.00")).status(1).build();
        attempt = PaymentTransaction.builder().invoice(invoice).gateway(PaymentGateway.VNPAY)
                .requestReference("REF-1").amount(new BigDecimal("100000.00")).currency("VND")
                .orderInfo("Thanh toan hoa don INV-1").expiresAt(LocalDateTime.now().minusMinutes(3))
                .build();
        when(repository.findByRequestReferenceForUpdate("REF-1")).thenReturn(Optional.of(attempt));
    }

    private VnPayCallbackData success() {
        return new VnPayCallbackData("REF-1", "GATEWAY-1", new BigDecimal("100000.00"), "NCB", "00", "00", null);
    }

    @Test
    void cr02_successForTransactionMarkedExpiredIsCurrentlyApplied() {
        attempt.setStatus(PaymentTransactionStatus.EXPIRED);

        String code = service.processVerified(success(), parameters).code();

        // Hành vi hiện tại: EXPIRED không bị loại nên hóa đơn vẫn được ghi nhận đã thu
        assertThat(code).isEqualTo("00");
        assertThat(attempt.getStatus()).isEqualTo(PaymentTransactionStatus.SUCCESS);
        verify(completionService).completeVnPay("INV-1");
    }

    @Test
    void cr02_successForPendingTransactionPastExpiryIsCurrentlyApplied() {
        attempt.setStatus(PaymentTransactionStatus.PENDING);

        String code = service.processVerified(success(), parameters).code();

        // Hành vi hiện tại: không so expiresAt với thời điểm nhận IPN
        assertThat(code).isEqualTo("00");
        verify(completionService).completeVnPay("INV-1");
    }
}
