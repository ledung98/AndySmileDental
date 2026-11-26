package com.andysmiledental.api.payment.dto.request;

import com.andysmiledental.api.constant.VnPayChannel;

/*
 * Yêu cầu tạo giao dịch VNPay tại quầy.
 * channel null được hiểu là LINK. renew = true khi thu ngân đổi kênh và cần bỏ giao dịch đang chờ để tạo mã mới.
 */
public record StartVnPayRequest(
        VnPayChannel channel,
        boolean renew
) {
}
