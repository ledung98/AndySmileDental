package com.andysmiledental.api.constant;

/* Kênh thu VNPay tại quầy. Không lưu vào database, chỉ quyết định tham số vnp_BankCode khi tạo URL. */
public enum VnPayChannel {
    // Trang VNPay mở trên máy quầy và hiện mã VNPAY-QR cho khách quét bằng app ngân hàng.
    APP_QR("VNPAYQR"),
    // Backend vẽ QR chứa URL thanh toán, khách quét bằng camera rồi tự chọn phương thức trên trang VNPay.
    LINK(null);

    private final String bankCode;

    VnPayChannel(String bankCode) {
        this.bankCode = bankCode;
    }

    // Trả mã ngân hàng gửi sang VNPay; null nghĩa là để khách tự chọn phương thức.
    public String bankCode() {
        return bankCode;
    }
}
