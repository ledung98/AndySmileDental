package com.andysmiledental.api.dto.response.admin;

import lombok.Builder;
import lombok.Getter;

import java.math.BigDecimal;
import java.util.List;

// Chất lượng và thanh toán trong một khoảng ngày: hồ sơ bệnh án chưa hoàn tất, đánh giá thấp, cơ cấu phương thức thanh toán
@Getter
@Builder
public class AdminQualitySummaryResponse {

    // Số ca đã khám xong (DONE hoặc WAITING_PAYMENT) trong kỳ
    private final long finishedBookings;
    // Trong số đó, số ca chưa có hồ sơ bệnh án hoặc hồ sơ chưa có chẩn đoán cuối
    private final long incompleteRecords;

    private final long totalRatings;
    // Điểm trung bình, null khi chưa có đánh giá nào trong kỳ
    private final Double averageRating;
    // Số đánh giá từ 1 đến 2 sao
    private final long lowRatings;
    private final int lowRatingMaxScore;

    private final List<PaymentMethodShare> paymentMethods;

    @Getter
    @Builder
    public static class PaymentMethodShare {
        // 0 OFFLINE, 1 VNPAY
        private final int method;
        private final long invoiceCount;
        private final BigDecimal amount;
    }
}
