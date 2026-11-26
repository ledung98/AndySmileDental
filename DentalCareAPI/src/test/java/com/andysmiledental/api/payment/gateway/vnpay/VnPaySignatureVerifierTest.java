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

        assertThat(verifier.buildCanonicalData(parameters)).isEqualTo(
                "vnp_Amount=10000000&vnp_OrderInfo=Thanh+toan+hoa+don&vnp_TmnCode=TESTCODE"
        );
        assertThat(signature).isEqualTo(
                "128865a4a93a5be1d69f617b7f21215cb408dd4249f0dbf5ecf9c22efadc5788"
                        + "22caa632d2f37a39b477304ef33a1f9ce211e0e69af99ba9e2497ecccfd2d5f4"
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
