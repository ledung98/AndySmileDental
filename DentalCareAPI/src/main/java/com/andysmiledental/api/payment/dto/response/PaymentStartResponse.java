package com.andysmiledental.api.payment.dto.response;

public record PaymentStartResponse(
        String paymentTransactionId,
        String requestReference,
        String paymentUrl
) {
}
