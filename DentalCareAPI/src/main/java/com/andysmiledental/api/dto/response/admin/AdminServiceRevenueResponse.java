package com.andysmiledental.api.dto.response.admin;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.util.List;

// Doanh thu đã thu theo dịch vụ trong tháng hiện tại
@Getter
@Setter
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class AdminServiceRevenueResponse {
    private int month;
    private int year;
    private List<ServiceRevenue> services;

    @Getter
    @Setter
    @Builder
    @AllArgsConstructor
    @NoArgsConstructor
    public static class ServiceRevenue {
        private String serviceName;
        private BigDecimal revenue;
        private long bookingCount;
    }
}
