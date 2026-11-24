package com.andysmiledental.api.payment.service;

import com.andysmiledental.api.constant.PaymentTransactionStatus;
import com.andysmiledental.api.entity.PaymentTransaction;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.payment.dto.response.PaymentStatusResponse;
import com.andysmiledental.api.payment.gateway.PaymentGatewayClient;
import com.andysmiledental.api.payment.gateway.vnpay.VnPayQueryClient;
import com.andysmiledental.api.repository.PaymentTransactionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class PaymentReconciliationService {

    private final PaymentTransactionRepository transactionRepository;
    private final VnPayQueryClient queryClient;
    private final PaymentGatewayClient gatewayClient;
    private final VnPayNotificationService notificationService;
    private final PaymentApplicationService paymentService;

    // Thu ngân hỏi VNPay khi IPN chưa tới; chỉ kết quả QueryDR có chữ ký đúng mới cập nhật DB.
    public PaymentStatusResponse reconcile(String reference, String cashierAccountId) {
        PaymentTransaction attempt = transactionRepository.findByRequestReference(reference)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy giao dịch VNPay"));
        if (attempt.getStatus() == PaymentTransactionStatus.PENDING
                || attempt.getStatus() == PaymentTransactionStatus.EXPIRED) {
            var result = queryClient.query(attempt);
            if (!"00".equals(result.get("vnp_ResponseCode"))) {
                throw new BadRequestException("VNPay chưa có kết quả cuối cho giao dịch này");
            }
            if ("01".equals(result.get("vnp_TransactionStatus"))) {
                throw new BadRequestException("VNPay đang xử lý giao dịch. Vui lòng kiểm tra lại sau.");
            }
            var processed = notificationService.processVerified(gatewayClient.parseCallback(result), result);
            if (!"00".equals(processed.code()) && !"02".equals(processed.code())) {
                throw new BadRequestException("Không thể đối chiếu giao dịch VNPay với hóa đơn");
            }
        }
        return paymentService.getStatus(reference, cashierAccountId, true);
    }
}
