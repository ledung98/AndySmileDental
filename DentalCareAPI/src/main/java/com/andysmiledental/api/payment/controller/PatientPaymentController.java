package com.andysmiledental.api.payment.controller;

import com.andysmiledental.api.constant.VnPayChannel;
import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.payment.dto.response.PaymentStartResponse;
import com.andysmiledental.api.payment.dto.response.PaymentStatusResponse;
import com.andysmiledental.api.payment.service.PaymentApplicationService;
import com.andysmiledental.api.security.CustomUserDetails;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/patient/payments/vnpay")
@RequiredArgsConstructor
public class PatientPaymentController {

    private final PaymentApplicationService paymentService;

    // Bệnh nhân tạo URL VNPay cho hóa đơn của hồ sơ thuộc tài khoản mình.
    @PostMapping("/invoices/{invoiceId}")
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<ApiResponse<PaymentStartResponse>> start(
            @PathVariable String invoiceId,
            @AuthenticationPrincipal CustomUserDetails user,
            HttpServletRequest request) {
        return ResponseEntity.ok(ApiResponse.success("Đã tạo yêu cầu thanh toán VNPay",
                paymentService.start(invoiceId, user.getAccountId(), false, clientIp(request),
                        VnPayChannel.LINK, false)));
    }

    // Bệnh nhân đọc kết quả đã được backend ghi nhận sau IPN.
    @GetMapping("/{reference}")
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<ApiResponse<PaymentStatusResponse>> status(
            @PathVariable String reference,
            @AuthenticationPrincipal CustomUserDetails user) {
        return ResponseEntity.ok(ApiResponse.success("Trạng thái thanh toán VNPay",
                paymentService.getStatus(reference, user.getAccountId(), false)));
    }

    // Dùng IP đã xác minh tại filter khi request đi qua Pages, local giữ IP kết nối trực tiếp.
    private String clientIp(HttpServletRequest request) {
        Object value = request.getAttribute("app.clientIp");
        return value instanceof String ip ? ip : request.getRemoteAddr();
    }
}
