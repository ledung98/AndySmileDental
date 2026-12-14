package com.andysmiledental.api.service.impl.admin;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

/* Kiểm thử các phép tính kỳ trước và phần trăm thay đổi của dashboard tổng quan. */
class AdminOverviewCalculatorTest {

    // Kỳ 7 ngày thì kỳ trước là 7 ngày liền ngay trước from
    @Test
    void previousRangeHasSameLengthAndEndsDayBeforeFrom() {
        LocalDate[] range = AdminOverviewCalculator.previousRange(
                LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 7));
        assertEquals(LocalDate.of(2026, 11, 24), range[0]);
        assertEquals(LocalDate.of(2026, 11, 30), range[1]);
    }

    // Kỳ một ngày thì kỳ trước là đúng ngày hôm trước
    @Test
    void previousRangeOfSingleDay() {
        LocalDate day = LocalDate.of(2026, 3, 1);
        LocalDate[] range = AdminOverviewCalculator.previousRange(day, day);
        assertEquals(LocalDate.of(2026, 2, 28), range[0]);
        assertEquals(LocalDate.of(2026, 2, 28), range[1]);
    }

    // Kỳ trước bằng 0 thì không có phần trăm thay đổi
    @Test
    void percentChangeIsNullWhenPreviousIsZero() {
        assertNull(AdminOverviewCalculator.percentChange(500, 0));
    }

    // Tăng 50 phần trăm và giảm 25 phần trăm
    @Test
    void percentChangeRelativeToPrevious() {
        assertEquals(50.0, AdminOverviewCalculator.percentChange(150, 100));
        assertEquals(-25.0, AdminOverviewCalculator.percentChange(75, 100));
    }

    // Số phút trung bình làm tròn một chữ số, chưa có dữ liệu thì trả null
    @Test
    void roundOneDecimalHandlesNullAndRounds() {
        assertNull(AdminOverviewCalculator.roundOneDecimal(null));
        assertEquals(12.3, AdminOverviewCalculator.roundOneDecimal(12.34));
        assertEquals(12.4, AdminOverviewCalculator.roundOneDecimal(12.36));
    }

    // Mức lấp đầy: 31 trên 36 chỗ, và ngày chưa mở lịch (capacity 0) trả 0 thay vì chia cho 0
    @Test
    void fillRateUsesRateWithZeroCapacityGuard() {
        assertEquals(86.1, AdminOverviewCalculator.rate(31, 36));
        assertEquals(0.0, AdminOverviewCalculator.rate(0, 0));
    }

    // Tỉ lệ làm tròn một chữ số, mẫu số 0 trả 0
    @Test
    void rateRoundsToOneDecimalAndHandlesZeroTotal() {
        assertEquals(66.7, AdminOverviewCalculator.rate(2, 3));
        assertEquals(0.0, AdminOverviewCalculator.rate(0, 0));
    }
}
