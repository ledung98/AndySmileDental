package com.andysmiledental.api.payment.gateway.vnpay;

import com.andysmiledental.api.entity.PaymentTransaction;
import com.andysmiledental.api.payment.dto.request.VnPayCallbackData;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class VnPayGatewayClientTest {

    private final VnPayProperties properties = properties();
    private final VnPaySignatureVerifier verifier = new VnPaySignatureVerifier(properties);
    private final VnPayGatewayClient gatewayClient = new VnPayGatewayClient(properties, verifier);

    @Test
    void createPaymentUrl_usesTransactionSnapshotAndValidSignature() {
        PaymentTransaction transaction = PaymentTransaction.builder()
                .requestReference("PAY-001")
                .amount(new BigDecimal("100000.00"))
                .currency("VND")
                .orderInfo("Thanh toan hoa don INV-001")
                .createdAt(LocalDateTime.of(2026, 11, 12, 10, 15, 30))
                .expiresAt(LocalDateTime.of(2026, 11, 12, 10, 30, 30))
                .build();

        String paymentUrl = gatewayClient.createPaymentUrl(transaction, "127.0.0.1");

        assertThat(paymentUrl).startsWith(properties.paymentUrl() + "?");
        assertThat(paymentUrl).contains("vnp_Amount=10000000");
        assertThat(paymentUrl).contains("vnp_TxnRef=PAY-001");
        assertThat(paymentUrl).contains("vnp_OrderInfo=Thanh+toan+hoa+don+INV-001");
        assertThat(paymentUrl).contains("vnp_CreateDate=20261112101530");
        assertThat(paymentUrl).contains("vnp_ExpireDate=20261112103030");
        assertThat(paymentUrl).contains("vnp_SecureHash=");
        assertThat(paymentUrl).doesNotContain("vnp_BankCode=");
    }

    @Test
    void createPaymentUrl_withBankCodeIncludesItInSignedData() {
        PaymentTransaction transaction = PaymentTransaction.builder()
                .requestReference("PAY-002")
                .amount(new BigDecimal("50000.00"))
                .currency("VND")
                .orderInfo("Thanh toan hoa don INV-002")
                .createdAt(LocalDateTime.of(2026, 11, 26, 9, 0, 0))
                .expiresAt(LocalDateTime.of(2026, 11, 26, 9, 5, 0))
                .build();

        String paymentUrl = gatewayClient.createPaymentUrl(transaction, "127.0.0.1", "VNPAYQR");

        assertThat(paymentUrl).contains("vnp_BankCode=VNPAYQR");
        assertThat(paymentUrl).contains("vnp_SecureHash=");
    }

    @Test
    void parseCallback_convertsAmountBackToVnd() {
        Map<String, String> parameters = new HashMap<>();
        parameters.put("vnp_TxnRef", "PAY-001");
        parameters.put("vnp_TransactionNo", "14567890");
        parameters.put("vnp_Amount", "10000000");
        parameters.put("vnp_BankCode", "NCB");
        parameters.put("vnp_ResponseCode", "00");
        parameters.put("vnp_TransactionStatus", "00");
        parameters.put("vnp_PayDate", "20261112102000");

        VnPayCallbackData result = gatewayClient.parseCallback(parameters);

        assertThat(result.requestReference()).isEqualTo("PAY-001");
        assertThat(result.gatewayTransactionReference()).isEqualTo("14567890");
        assertThat(result.amount()).isEqualByComparingTo("100000.00");
        assertThat(result.responseCode()).isEqualTo("00");
        assertThat(result.transactionStatus()).isEqualTo("00");
    }

    // Tạo cấu hình sandbox giả lập để unit test không phụ thuộc biến môi trường.
    private VnPayProperties properties() {
        return new VnPayProperties(
                "2.1.0",
                "pay",
                "TESTCODE",
                "test-secret",
                "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html",
                "https://sandbox.vnpayment.vn/merchant_webapi/api/transaction",
                "http://localhost:5173/payment/result",
                ""
        );
    }
}
