package com.andysmiledental.api.payment.controller;

import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.payment.dto.request.StartVnPayRequest;
import com.andysmiledental.api.payment.dto.response.PaymentStartResponse;
import com.andysmiledental.api.payment.dto.response.PaymentStatusResponse;
import com.andysmiledental.api.payment.service.PaymentApplicationService;
import com.andysmiledental.api.payment.service.PaymentReconciliationService;
import com.andysmiledental.api.security.CustomUserDetails;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/cashier/payments/vnpay")
@RequiredArgsConstructor
public class CashierPaymentController {

    private final PaymentApplicationService paymentService;
    private final PaymentReconciliationService reconciliationService;

    // Thu ngân tạo giao dịch VNPay theo kênh APP_QR hoặc LINK cho cả bệnh nhân có tài khoản và khách walk-in.
    @PostMapping("/invoices/{invoiceId}")
    @PreAuthorize("hasAnyRole('ADMIN','RECEPTIONIST')")
    public ResponseEntity<ApiResponse<PaymentStartResponse>> start(
            @PathVariable String invoiceId,
            @RequestBody(required = false) StartVnPayRequest body,
            @AuthenticationPrincipal CustomUserDetails user,
            HttpServletRequest request) {
        StartVnPayRequest options = body == null ? new StartVnPayRequest(null, false) : body;
        return ResponseEntity.ok(ApiResponse.success("Đã tạo mã thanh toán VNPay",
                paymentService.start(invoiceId, user.getAccountId(), true, clientIp(request),
                        options.channel(), options.renew())));
    }

    // Thu ngân xem trạng thái giao dịch của hóa đơn sau khi khách thanh toán.
    @GetMapping("/{reference}")
    @PreAuthorize("hasAnyRole('ADMIN','RECEPTIONIST')")
    public ResponseEntity<ApiResponse<PaymentStatusResponse>> status(
            @PathVariable String reference,
            @AuthenticationPrincipal CustomUserDetails user) {
        return ResponseEntity.ok(ApiResponse.success("Trạng thái thanh toán VNPay",
                paymentService.getStatus(reference, user.getAccountId(), true)));
    }

    // Thu ngân gọi QueryDR khi IPN chưa đến để phục hồi trạng thái thanh toán.
    @PostMapping("/{reference}/reconcile")
    @PreAuthorize("hasAnyRole('ADMIN','RECEPTIONIST')")
    public ResponseEntity<ApiResponse<PaymentStatusResponse>> reconcile(
            @PathVariable String reference,
            @AuthenticationPrincipal CustomUserDetails user) {
        return ResponseEntity.ok(ApiResponse.success("Đã đối soát giao dịch VNPay",
                reconciliationService.reconcile(reference, user.getAccountId())));
    }

    // Dùng IP đã xác minh tại filter khi request đi qua Pages, local giữ IP kết nối trực tiếp.
    private String clientIp(HttpServletRequest request) {
        Object value = request.getAttribute("app.clientIp");
        return value instanceof String ip ? ip : request.getRemoteAddr();
    }
}
