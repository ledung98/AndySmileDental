package com.andysmiledental.api.dto.response.admin;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdminDashboardSummaryResponse {

    // Lịch khám hôm nay, không gồm CANCELLED và NO_SHOW.
    private long totalAppointmentsToday;
    private long checkedInAppointmentsToday;

    // Doanh thu chỉ tính từ Invoice có trạng thái PAID.
    private BigDecimal paidRevenueThisMonth;
    private BigDecimal paidRevenueLastMonth;

    // Hồ sơ bệnh nhân mới chưa bị xóa mềm.
    private long newPatientsThisMonth;
    private long newPatientsLastMonth;

    // Tỷ lệ hoàn thành = DONE / lịch không còn PENDING trong tháng hiện tại.
    private long completedAppointmentsThisMonth;
    private long eligibleAppointmentsThisMonth;
    private long noShowAppointmentsThisMonth;
    private double completionRate;
}
