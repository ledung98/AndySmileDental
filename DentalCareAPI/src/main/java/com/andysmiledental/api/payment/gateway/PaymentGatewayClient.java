package com.andysmiledental.api.payment.gateway;

import com.andysmiledental.api.entity.PaymentTransaction;
import com.andysmiledental.api.payment.dto.request.VnPayCallbackData;

import java.util.Map;

public interface PaymentGatewayClient {

    // Tạo URL chuyển hướng thanh toán từ dữ liệu giao dịch đã lưu trong hệ thống.
    String createPaymentUrl(PaymentTransaction transaction, String clientIpAddress);

    // Kiểm tra chữ ký callback trước khi sử dụng dữ liệu do cổng thanh toán gửi về.
    boolean verifyCallback(Map<String, String> parameters);

    // Chuyển tham số callback đã nhận thành DTO dùng chung cho tầng nghiệp vụ.
    VnPayCallbackData parseCallback(Map<String, String> parameters);
}
