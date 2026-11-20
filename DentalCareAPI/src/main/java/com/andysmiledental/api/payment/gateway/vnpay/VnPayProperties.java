package com.andysmiledental.api.payment.gateway.vnpay;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "vnpay")
public record VnPayProperties(
        String version,
        String command,
        String tmnCode,
        String hashSecret,
        String paymentUrl,
        String queryUrl,
        String returnUrl,
        String ipnUrl
) {
}
