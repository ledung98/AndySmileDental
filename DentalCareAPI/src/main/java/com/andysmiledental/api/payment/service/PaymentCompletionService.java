package com.andysmiledental.api.payment.service;

import com.andysmiledental.api.entity.Invoice;

public interface PaymentCompletionService {

    // Hoàn tất khoản thu OFFLINE do Admin hoặc Lễ tân xác nhận.
    Invoice completeOffline(String invoiceId, String cashierAccountId);

    // Hoàn tất khoản thu VNPAY sau khi callback đã được xác thực hợp lệ.
    Invoice completeVnPay(String invoiceId);
}
