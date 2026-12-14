package com.andysmiledental.api.dto.response.admin;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.util.List;

/* Mức lấp đầy lịch của các ngày sắp tới: số chỗ đã đặt trên tổng chỗ mở của các bác sĩ đã được duyệt lịch. */
@Getter
@Setter
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class AdminForwardCapacityResponse {
    private List<Day> days;

    /* Một ngày: capacity bằng 0 nghĩa là chưa có bác sĩ nào mở lịch ngày đó. */
    @Getter
    @Setter
    @Builder
    @AllArgsConstructor
    @NoArgsConstructor
    public static class Day {
        private LocalDate date;
        private long booked;
        private long capacity;
        // Phần trăm đã đặt, làm tròn một chữ số thập phân, 0 khi capacity bằng 0
        private double fillRate;
    }
}
