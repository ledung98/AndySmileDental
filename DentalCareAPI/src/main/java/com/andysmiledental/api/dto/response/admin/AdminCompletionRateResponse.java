package com.andysmiledental.api.dto.response.admin;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdminCompletionRateResponse {

    // Chỉ tính lịch đến hết ngày hôm qua để số liệu đã có kết quả cuối cùng.
    private long completedAppointmentsThisMonth;
    private long eligibleAppointmentsThisMonth;
    private long noShowAppointmentsThisMonth;
    private double completionRate;
}
