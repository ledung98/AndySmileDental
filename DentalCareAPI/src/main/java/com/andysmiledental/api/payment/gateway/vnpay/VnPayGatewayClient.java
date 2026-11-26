package com.andysmiledental.api.payment.gateway.vnpay;

import com.andysmiledental.api.entity.PaymentTransaction;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.payment.dto.request.VnPayCallbackData;
import com.andysmiledental.api.payment.gateway.PaymentGatewayClient;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.Map;

@Component
@RequiredArgsConstructor
public class VnPayGatewayClient implements PaymentGatewayClient {

    private static final ZoneId VIETNAM_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter VNPAY_DATE_FORMAT = DateTimeFormatter.ofPattern("yyyyMMddHHmmss");

    private final VnPayProperties properties;
    private final VnPaySignatureVerifier signatureVerifier;

    // Tạo URL PAY 2.1.0 từ snapshot PaymentTransaction, không nhận amount từ client.
    // bankCode = VNPAYQR đưa khách thẳng tới mã QR quét bằng app ngân hàng; null để khách tự chọn.
    @Override
    public String createPaymentUrl(PaymentTransaction transaction, String clientIpAddress, String bankCode) {
        validatePaymentConfiguration();
        validateTransaction(transaction);

        Map<String, String> parameters = new HashMap<>();
        parameters.put("vnp_Version", properties.version());
        parameters.put("vnp_Command", properties.command());
        parameters.put("vnp_TmnCode", properties.tmnCode());
        parameters.put("vnp_Amount", toVnPayAmount(transaction.getAmount()));
        parameters.put("vnp_CurrCode", transaction.getCurrency());
        parameters.put("vnp_TxnRef", transaction.getRequestReference());
        parameters.put("vnp_OrderInfo", transaction.getOrderInfo());
        parameters.put("vnp_OrderType", "other");
        parameters.put("vnp_Locale", "vn");
        parameters.put("vnp_ReturnUrl", properties.returnUrl());
        parameters.put("vnp_IpAddr", normalizeClientIp(clientIpAddress));
        parameters.put("vnp_CreateDate", transaction.getCreatedAt()
                .atZone(VIETNAM_ZONE).format(VNPAY_DATE_FORMAT));
        parameters.put("vnp_ExpireDate", transaction.getExpiresAt()
                .atZone(VIETNAM_ZONE).format(VNPAY_DATE_FORMAT));
        if (!isBlank(bankCode)) {
            parameters.put("vnp_BankCode", bankCode.trim());
        }

        String canonicalData = signatureVerifier.buildCanonicalData(parameters);
        String signature = signatureVerifier.sign(parameters);
        return properties.paymentUrl() + "?" + canonicalData + "&vnp_SecureHash=" + signature;
    }

    // Kiểm tra callback bằng toàn bộ tham số vnp_ ngoại trừ trường chữ ký.
    @Override
    public boolean verifyCallback(Map<String, String> parameters) {
        return signatureVerifier.verify(parameters, parameters.get("vnp_SecureHash"));
    }

    // Parse các trường callback cần cho đối chiếu giao dịch và Invoice.
    @Override
    public VnPayCallbackData parseCallback(Map<String, String> parameters) {
        return new VnPayCallbackData(
                parameters.get("vnp_TxnRef"),
                parameters.get("vnp_TransactionNo"),
                fromVnPayAmount(parameters.get("vnp_Amount")),
                parameters.get("vnp_BankCode"),
                parameters.get("vnp_ResponseCode"),
                parameters.get("vnp_TransactionStatus"),
                parameters.get("vnp_PayDate")
        );
    }

    // Chuyển số tiền VND sang định dạng VNPay nhân 100 và không có phần thập phân.
    private String toVnPayAmount(BigDecimal amount) {
        try {
            return amount.movePointRight(2).setScale(0, RoundingMode.UNNECESSARY).toPlainString();
        } catch (ArithmeticException exception) {
            throw new BadRequestException("Số tiền giao dịch không hợp lệ cho VNPay");
        }
    }

    // Chuyển số tiền callback VNPay về giá trị VND lưu trong database.
    private BigDecimal fromVnPayAmount(String amount) {
        if (amount == null || amount.isBlank()) {
            throw new BadRequestException("Callback VNPay thiếu vnp_Amount");
        }
        try {
            return new BigDecimal(amount).movePointLeft(2).setScale(2, RoundingMode.UNNECESSARY);
        } catch (NumberFormatException | ArithmeticException exception) {
            throw new BadRequestException("vnp_Amount không hợp lệ");
        }
    }

    // Kiểm tra snapshot giao dịch có đủ dữ liệu bắt buộc để tạo URL thanh toán.
    private void validateTransaction(PaymentTransaction transaction) {
        if (transaction == null || transaction.getAmount() == null
                || transaction.getRequestReference() == null || transaction.getOrderInfo() == null
                || transaction.getCreatedAt() == null || transaction.getExpiresAt() == null) {
            throw new BadRequestException("Giao dịch thiếu dữ liệu để tạo URL VNPay");
        }
        if (transaction.getAmount().signum() <= 0) {
            throw new BadRequestException("Số tiền giao dịch phải lớn hơn 0");
        }
    }

    // Kiểm tra các cấu hình công khai và mã merchant trước khi gọi sandbox.
    private void validatePaymentConfiguration() {
        if (isBlank(properties.version()) || isBlank(properties.command())
                || isBlank(properties.tmnCode()) || isBlank(properties.paymentUrl())
                || isBlank(properties.returnUrl())) {
            throw new BadRequestException("Chưa cấu hình đầy đủ thông tin VNPay sandbox");
        }
    }

    // Chuẩn hóa địa chỉ IP dùng trong request PAY.
    private String normalizeClientIp(String clientIpAddress) {
        return isBlank(clientIpAddress) ? "127.0.0.1" : clientIpAddress.trim();
    }

    // Kiểm tra chuỗi cấu hình rỗng.
    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
