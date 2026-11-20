package com.andysmiledental.api.payment.gateway.vnpay;

import org.junit.jupiter.api.Test;

import java.util.LinkedHashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class VnPaySignatureVerifierTest {

    private final VnPaySignatureVerifier verifier = new VnPaySignatureVerifier(properties());

    @Test
    void sign_fixedVector_returnsExpectedHmacSha512() {
        Map<String, String> parameters = new LinkedHashMap<>();
        parameters.put("vnp_TmnCode", "TESTCODE");
        parameters.put("vnp_OrderInfo", "Thanh toan hoa don");
        parameters.put("vnp_Amount", "10000000");

        String signature = verifier.sign(parameters);

        assertThat(signature).isEqualTo(
                "7b1b80de9238bcf3b71739814cb6bd2576c00ef5143da2cfc00a44dbbac6fe0c"
                        + "cb769c816ece0d6e2b8992edf44cf12d7ecf3d360fd5dfac0803e8b9188ac2fc"
        );
    }

    @Test
    void verify_ignoresSignatureFieldsAndRejectsChangedData() {
        Map<String, String> parameters = new LinkedHashMap<>();
        parameters.put("vnp_TmnCode", "TESTCODE");
        parameters.put("vnp_Amount", "10000000");
        String signature = verifier.sign(parameters);
        parameters.put("vnp_SecureHashType", "SHA512");
        parameters.put("vnp_SecureHash", signature);

        assertThat(verifier.verify(parameters, signature)).isTrue();

        parameters.put("vnp_Amount", "20000000");
        assertThat(verifier.verify(parameters, signature)).isFalse();
    }

    // Tạo cấu hình cố định, không sử dụng credential sandbox thật trong unit test.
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
