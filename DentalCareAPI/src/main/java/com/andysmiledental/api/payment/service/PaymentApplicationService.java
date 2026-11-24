package com.andysmiledental.api.payment.service;

import com.andysmiledental.api.payment.dto.response.PaymentStartResponse;
import com.andysmiledental.api.payment.dto.response.PaymentStatusResponse;

public interface PaymentApplicationService {
    // Tạo hoặc dùng lại lần thử VNPay còn hiệu lực cho hóa đơn đã chốt.
    PaymentStartResponse start(String invoiceId, String accountId, boolean cashier, String clientIp);

    // Chỉ người sở hữu hóa đơn hoặc nhân viên thu ngân được xem trạng thái giao dịch.
    PaymentStatusResponse getStatus(String reference, String accountId, boolean cashier);
}
