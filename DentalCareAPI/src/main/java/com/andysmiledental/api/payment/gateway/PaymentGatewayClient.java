package com.andysmiledental.api.payment.gateway;

import com.andysmiledental.api.entity.PaymentTransaction;
import com.andysmiledental.api.payment.dto.request.VnPayCallbackData;

import java.util.Map;

public interface PaymentGatewayClient {

    // Tạo URL chuyển hướng thanh toán từ dữ liệu giao dịch đã lưu, để khách tự chọn phương thức trên cổng.
    default String createPaymentUrl(PaymentTransaction transaction, String clientIpAddress) {
        return createPaymentUrl(transaction, clientIpAddress, null);
    }

    // Tạo URL thanh toán kèm mã phương thức; bankCode null nghĩa là không ép phương thức.
    String createPaymentUrl(PaymentTransaction transaction, String clientIpAddress, String bankCode);

    // Kiểm tra chữ ký callback trước khi sử dụng dữ liệu do cổng thanh toán gửi về.
    boolean verifyCallback(Map<String, String> parameters);

    // Chuyển tham số callback đã nhận thành DTO dùng chung cho tầng nghiệp vụ.
    VnPayCallbackData parseCallback(Map<String, String> parameters);
}
