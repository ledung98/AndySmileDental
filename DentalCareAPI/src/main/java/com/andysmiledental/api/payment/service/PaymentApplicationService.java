package com.andysmiledental.api.payment.service;

import com.andysmiledental.api.constant.VnPayChannel;
import com.andysmiledental.api.payment.dto.response.PaymentStartResponse;
import com.andysmiledental.api.payment.dto.response.PaymentStatusResponse;

public interface PaymentApplicationService {
    // Tạo hoặc dùng lại lần thử VNPay còn hiệu lực, kênh mặc định để khách tự chọn phương thức.
    default PaymentStartResponse start(String invoiceId, String accountId, boolean cashier, String clientIp) {
        return start(invoiceId, accountId, cashier, clientIp, VnPayChannel.LINK, false);
    }

    // Tạo giao dịch theo kênh thu; renew bỏ giao dịch đang chờ để tạo mã mới khi thu ngân đổi kênh.
    PaymentStartResponse start(String invoiceId, String accountId, boolean cashier, String clientIp,
                               VnPayChannel channel, boolean renew);

    // Chỉ người sở hữu hóa đơn hoặc nhân viên thu ngân được xem trạng thái giao dịch.
    PaymentStatusResponse getStatus(String reference, String accountId, boolean cashier);
}
