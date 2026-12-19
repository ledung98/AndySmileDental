package com.andysmiledental.api.payment.gateway.vnpay;

import com.andysmiledental.api.entity.PaymentTransaction;
import com.andysmiledental.api.exception.BadRequestException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Component
@RequiredArgsConstructor
public class VnPayQueryClient {

    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.ofPattern("yyyyMMddHHmmss");
    private static final String[] RESPONSE_FIELDS = {
            "vnp_ResponseId", "vnp_Command", "vnp_ResponseCode", "vnp_Message", "vnp_TmnCode",
            "vnp_TxnRef", "vnp_Amount", "vnp_BankCode", "vnp_PayDate", "vnp_TransactionNo",
            "vnp_TransactionType", "vnp_TransactionStatus", "vnp_OrderInfo",
            "vnp_PromotionCode", "vnp_PromotionAmount"
    };

    private final VnPayProperties properties;
    private final VnPaySignatureVerifier signatureVerifier;
    // Spring Boot 4 chỉ tạo bean ObjectMapper của Jackson 3 (tools.jackson), không có bean Jackson 2
    // (com.fasterxml) để inject; tự tạo một instance dùng chung như các class khác trong dự án.
    private static final ObjectMapper objectMapper = new ObjectMapper();

    @Value("${vnpay.query-ip:127.0.0.1}")
    private String queryIp;

    // Gửi QueryDR cho một lần thử đã lưu và xác minh chữ ký phản hồi trước khi trả về service.
    public Map<String, String> query(PaymentTransaction attempt) {
        if (properties.queryUrl() == null || properties.queryUrl().isBlank()) {
            throw new BadRequestException("Chưa cấu hình URL đối soát VNPay");
        }
        try {
            Map<String, String> request = new LinkedHashMap<>();
            request.put("vnp_RequestId", UUID.randomUUID().toString().replace("-", ""));
            request.put("vnp_Version", properties.version());
            request.put("vnp_Command", "querydr");
            request.put("vnp_TmnCode", properties.tmnCode());
            request.put("vnp_TxnRef", attempt.getRequestReference());
            request.put("vnp_TransactionDate", attempt.getCreatedAt().format(DATE_FORMAT));
            request.put("vnp_CreateDate", LocalDateTime.now().format(DATE_FORMAT));
            request.put("vnp_IpAddr", queryIp);
            request.put("vnp_OrderInfo", attempt.getOrderInfo());
            request.put("vnp_SecureHash", signatureVerifier.signRaw(String.join("|",
                    request.get("vnp_RequestId"), request.get("vnp_Version"), request.get("vnp_Command"),
                    request.get("vnp_TmnCode"), request.get("vnp_TxnRef"), request.get("vnp_TransactionDate"),
                    request.get("vnp_CreateDate"), request.get("vnp_IpAddr"), request.get("vnp_OrderInfo"))));

            HttpRequest httpRequest = HttpRequest.newBuilder(URI.create(properties.queryUrl()))
                    .timeout(Duration.ofSeconds(10))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(request)))
                    .build();
            try (HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build()) {
                HttpResponse<String> response = client.send(httpRequest,
                        HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
                if (response.statusCode() != 200) {
                    throw new BadRequestException("VNPay chưa trả kết quả đối soát");
                }
                Map<String, String> result = objectMapper.readValue(response.body(), new TypeReference<>() {});
                if (!properties.tmnCode().equals(result.get("vnp_TmnCode"))
                        || !attempt.getRequestReference().equals(result.get("vnp_TxnRef"))
                        || !validResponseSignature(result)) {
                    throw new BadRequestException("Kết quả đối soát VNPay không hợp lệ");
                }
                return result;
            }
        } catch (BadRequestException exception) {
            throw exception;
        } catch (Exception exception) {
            // Ghi exception gốc để xem trong log Render; thông báo gửi cho thu ngân không kèm chi tiết kỹ thuật.
            log.warn("Đối soát VNPay lỗi cho giao dịch {}", attempt.getRequestReference(), exception);
            throw new BadRequestException("Chưa đối soát được với VNPay. Hóa đơn vẫn chờ, có thể đối chiếu trên cổng VNPay hoặc thu tiền mặt.");
        }
    }

    // QueryDR ký theo thứ tự trường cố định trong tài liệu VNPay, gồm cả giá trị rỗng.
    private boolean validResponseSignature(Map<String, String> result) {
        StringBuilder raw = new StringBuilder();
        for (String field : RESPONSE_FIELDS) {
            if (raw.length() > 0) raw.append('|');
            String value = result.get(field);
            raw.append(value == null ? "" : value);
        }
        String actual = result.get("vnp_SecureHash");
        if (actual == null) return false;
        String expected = signatureVerifier.signRaw(raw.toString());
        return MessageDigest.isEqual(expected.getBytes(StandardCharsets.US_ASCII),
                actual.toLowerCase().getBytes(StandardCharsets.US_ASCII));
    }
}
