package com.andysmiledental.api.payment.gateway.vnpay;

import com.andysmiledental.api.exception.BadRequestException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Map;
import java.util.SortedMap;
import java.util.TreeMap;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
public class VnPaySignatureVerifier {

    private static final String HMAC_ALGORITHM = "HmacSHA512";
    private final VnPayProperties properties;

    // Tạo chữ ký HMAC SHA-512 từ các tham số VNPay đã sắp xếp theo tên khóa.
    public String sign(Map<String, String> parameters) {
        return signRaw(buildCanonicalData(parameters));
    }

    // QueryDR dùng chuỗi ký phân tách bằng dấu | thay vì query string của PAY.
    public String signRaw(String data) {
        String secret = requireHashSecret();
        try {
            Mac mac = Mac.getInstance(HMAC_ALGORITHM);
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), HMAC_ALGORITHM));
            byte[] signature = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            return toLowerHex(signature);
        } catch (Exception exception) {
            throw new IllegalStateException("Không thể tạo chữ ký VNPay", exception);
        }
    }

    // Xác minh chữ ký bằng phép so sánh constant-time để hạn chế timing attack.
    public boolean verify(Map<String, String> parameters, String receivedSignature) {
        if (receivedSignature == null || receivedSignature.isBlank()) {
            return false;
        }
        String expectedSignature = sign(parameters);
        return MessageDigest.isEqual(
                expectedSignature.getBytes(StandardCharsets.US_ASCII),
                receivedSignature.toLowerCase().getBytes(StandardCharsets.US_ASCII)
        );
    }

    // Dựng chuỗi dữ liệu chuẩn, bỏ giá trị rỗng và các trường chữ ký của VNPay.
    public String buildCanonicalData(Map<String, String> parameters) {
        SortedMap<String, String> sortedParameters = new TreeMap<>(parameters);
        return sortedParameters.entrySet().stream()
                .filter(entry -> entry.getValue() != null && !entry.getValue().isBlank())
                .filter(entry -> !"vnp_SecureHash".equals(entry.getKey()))
                .filter(entry -> !"vnp_SecureHashType".equals(entry.getKey()))
                .map(entry -> encode(entry.getKey()) + "=" + encode(entry.getValue()))
                .collect(Collectors.joining("&"));
    }

    // Mã hóa tham số theo UTF-8 và dùng %20 cho dấu cách theo định dạng URL VNPay.
    public String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8).replace("+", "%20");
    }

    // Chuyển byte chữ ký thành chuỗi hexadecimal chữ thường.
    private String toLowerHex(byte[] bytes) {
        StringBuilder result = new StringBuilder(bytes.length * 2);
        for (byte value : bytes) {
            result.append(String.format("%02x", value));
        }
        return result.toString();
    }

    // Kiểm tra secret đã được người vận hành cung cấp qua biến môi trường.
    private String requireHashSecret() {
        if (properties.hashSecret() == null || properties.hashSecret().isBlank()) {
            throw new BadRequestException("Chưa cấu hình VNPAY_HASH_SECRET");
        }
        return properties.hashSecret();
    }
}
