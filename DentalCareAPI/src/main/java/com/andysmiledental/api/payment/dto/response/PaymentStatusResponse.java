package com.andysmiledental.api.payment.dto.response;

import com.andysmiledental.api.constant.PaymentTransactionStatus;

import java.math.BigDecimal;

public record PaymentStatusResponse(
        String paymentTransactionId,
        String invoiceId,
        String requestReference,
        BigDecimal amount,
        PaymentTransactionStatus status,
        Integer invoiceStatus
) {
}
