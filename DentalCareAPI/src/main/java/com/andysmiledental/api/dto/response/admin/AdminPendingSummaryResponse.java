package com.andysmiledental.api.dto.response.admin;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

// Tổng hợp hoá đơn PENDING đang chờ thu, kèm số hoá đơn chờ quá ngưỡng giờ
@Getter
@Setter
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class AdminPendingSummaryResponse {
    private long pendingCount;
    private BigDecimal pendingAmount;
    private long overdueCount;
    private int overdueThresholdHours;
}
