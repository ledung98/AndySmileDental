package com.andysmiledental.api.payment.controller;

import com.andysmiledental.api.payment.service.VnPayNotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/public/payments/vnpay")
@RequiredArgsConstructor
public class VnPayCallbackController {

    private final VnPayNotificationService notificationService;

    // VNPay gọi IPN qua URL công khai; chữ ký VNPay được xác minh trước khi ghi dữ liệu.
    // Response theo giao thức VNPay nên dùng RspCode/Message thay vì ApiResponse.
    @GetMapping("/ipn")
    @PreAuthorize("permitAll()")
    public ResponseEntity<Map<String, String>> ipn(@RequestParam Map<String, String> parameters) {
        try {
            var result = notificationService.process(parameters);
            return ResponseEntity.ok(Map.of("RspCode", result.code(), "Message", result.message()));
        } catch (RuntimeException exception) {
            return ResponseEntity.ok(Map.of("RspCode", "99", "Message", "System error"));
        }
    }
}
