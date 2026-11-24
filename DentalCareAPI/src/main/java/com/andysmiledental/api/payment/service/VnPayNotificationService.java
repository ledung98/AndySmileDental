package com.andysmiledental.api.payment.service;

import com.andysmiledental.api.constant.PaymentTransactionStatus;
import com.andysmiledental.api.constant.PaymentGateway;
import com.andysmiledental.api.entity.PaymentTransaction;
import com.andysmiledental.api.payment.dto.request.VnPayCallbackData;
import com.andysmiledental.api.payment.gateway.PaymentGatewayClient;
import com.andysmiledental.api.payment.gateway.vnpay.VnPayProperties;
import com.andysmiledental.api.repository.PaymentTransactionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class VnPayNotificationService {

    private final PaymentGatewayClient gatewayClient;
    private final VnPayProperties properties;
    private final PaymentTransactionRepository transactionRepository;
    private final PaymentCompletionService completionService;

    public record IpnResult(String code, String message) {
    }

    // Chỉ IPN có chữ ký đúng và khớp giao dịch đã lưu mới được đổi trạng thái thanh toán.
    @Transactional
    public IpnResult process(Map<String, String> parameters) {
        if (!gatewayClient.verifyCallback(parameters)) {
            return new IpnResult("97", "Invalid signature");
        }
        if (!properties.tmnCode().equals(parameters.get("vnp_TmnCode"))) {
            return new IpnResult("99", "Invalid merchant");
        }

        return processVerified(gatewayClient.parseCallback(parameters), parameters);
    }

    // Dùng chung phần đối chiếu DB cho IPN và kết quả QueryDR đã xác minh chữ ký.
    @Transactional
    public IpnResult processVerified(VnPayCallbackData callback, Map<String, String> parameters) {
        if (callback.requestReference() == null || callback.requestReference().isBlank()) {
            return new IpnResult("01", "Order not found");
        }
        PaymentTransaction attempt = transactionRepository
                .findByRequestReferenceForUpdate(callback.requestReference()).orElse(null);
        if (attempt == null) {
            return new IpnResult("01", "Order not found");
        }
        if (attempt.getGateway() != PaymentGateway.VNPAY) {
            return new IpnResult("99", "Invalid gateway");
        }
        if (attempt.getStatus() == PaymentTransactionStatus.SUCCESS
                || attempt.getStatus() == PaymentTransactionStatus.FAILED
                || attempt.getStatus() == PaymentTransactionStatus.CANCELLED) {
            return new IpnResult("02", "Order already confirmed");
        }
        if (attempt.getAmount().compareTo(callback.amount()) != 0
                || attempt.getInvoice().getFinalAmount().compareTo(attempt.getAmount()) != 0) {
            return new IpnResult("04", "Invalid amount");
        }
        if (!"VND".equals(attempt.getCurrency())
                || (parameters.containsKey("vnp_CurrCode")
                    && !attempt.getCurrency().equals(parameters.get("vnp_CurrCode")))
                || !attempt.getOrderInfo().equals(parameters.get("vnp_OrderInfo"))) {
            return new IpnResult("99", "Invalid order data");
        }
        // Một hóa đơn đã thu qua đường khác cần được đối chiếu thủ công, không ghi thêm giao dịch thành công.
        if (attempt.getInvoice().getStatus() != 1) {
            return new IpnResult("02", "Invoice already settled");
        }

        attempt.setResponseCode(callback.responseCode());
        attempt.setGatewayTransactionReference(callback.gatewayTransactionReference());
        attempt.setResponseMessage("VNPay transaction status: " + callback.transactionStatus());
        if ("00".equals(callback.responseCode()) && "00".equals(callback.transactionStatus())) {
            if (callback.gatewayTransactionReference() == null
                    || callback.gatewayTransactionReference().isBlank()) {
                return new IpnResult("99", "Missing transaction reference");
            }
            completionService.completeVnPay(attempt.getInvoice().getInvoiceId());
            attempt.setStatus(PaymentTransactionStatus.SUCCESS);
            attempt.setPaidAt(LocalDateTime.now());
        } else if ("01".equals(callback.transactionStatus())) {
            return new IpnResult("99", "Transaction not completed");
        } else {
            attempt.setStatus(PaymentTransactionStatus.FAILED);
        }
        transactionRepository.save(attempt);
        return new IpnResult("00", "Confirm Success");
    }
}
