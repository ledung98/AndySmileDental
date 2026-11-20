package com.andysmiledental.api.payment.dto.request;

import java.math.BigDecimal;

public record VnPayCallbackData(
        String requestReference,
        String gatewayTransactionReference,
        BigDecimal amount,
        String bankCode,
        String responseCode,
        String transactionStatus,
        String payDate
) {
}
