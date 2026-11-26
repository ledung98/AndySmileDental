package com.andysmiledental.api.payment.dto.response;

import com.andysmiledental.api.constant.VnPayChannel;

import java.time.LocalDateTime;

/*
 * Kết quả tạo giao dịch VNPay.
 * qrImage chỉ có ở kênh LINK tại quầy: ảnh PNG data URI chứa URL thanh toán, Frontend không hiển thị text URL.
 */
public record PaymentStartResponse(
        String paymentTransactionId,
        String requestReference,
        String paymentUrl,
        VnPayChannel channel,
        LocalDateTime expiresAt,
        String qrImage
) {
}
