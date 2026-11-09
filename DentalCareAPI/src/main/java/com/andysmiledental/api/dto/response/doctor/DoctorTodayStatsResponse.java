package com.andysmiledental.api.dto.response.doctor;

import lombok.Builder;
import lombok.Getter;
import java.math.BigDecimal;

@Getter
@Builder
public class DoctorTodayStatsResponse {
    private final long totalBookingsToday;
    private final long completedBookingsToday;
    private final long waitingBookingsToday;
    private final long completedSessionsThisMonth;
    private final long completedSessionsLastMonth;
    private final BigDecimal contributedRevenueThisMonth;
    private final BigDecimal contributedRevenueLastMonth;
}
