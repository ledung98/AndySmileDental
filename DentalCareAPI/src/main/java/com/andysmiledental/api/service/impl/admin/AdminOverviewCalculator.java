package com.andysmiledental.api.service.impl.admin;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

/* Các phép tính thuần cho dashboard tổng quan, tách riêng để kiểm thử không cần Spring. */
final class AdminOverviewCalculator {

    private AdminOverviewCalculator() {
    }

    /* Số ngày của kỳ, tính cả hai đầu mút. */
    static long daysInclusive(LocalDate from, LocalDate to) {
        return ChronoUnit.DAYS.between(from, to) + 1;
    }

    /*
     * Kỳ trước là khoảng cùng số ngày, kết thúc ngay trước from.
     * Với kiểu "tháng", FE tự gửi from/to của tháng trước nên quy tắc cùng số ngày chỉ là mặc định.
     * Trả về [previousFrom, previousTo].
     */
    static LocalDate[] previousRange(LocalDate from, LocalDate to) {
        long days = daysInclusive(from, to);
        return new LocalDate[]{from.minusDays(days), from.minusDays(1)};
    }

    /* Phần trăm thay đổi tương đối, làm tròn một chữ số thập phân; null khi kỳ trước bằng 0. */
    static Double percentChange(double current, double previous) {
        if (previous == 0D) {
            return null;
        }
        double value = (current - previous) * 100D / previous;
        return Math.round(value * 10D) / 10D;
    }

    /* Làm tròn một chữ số thập phân, dùng cho số phút trung bình; null khi chưa có dữ liệu. */
    static Double roundOneDecimal(Number value) {
        if (value == null) {
            return null;
        }
        return Math.round(value.doubleValue() * 10D) / 10D;
    }

    /* Tỉ lệ phần trăm part/total, làm tròn một chữ số thập phân; 0 khi total bằng 0. */
    static double rate(long part, long total) {
        if (total == 0) {
            return 0D;
        }
        return Math.round(part * 1000D / total) / 10D;
    }
}
