package com.andysmiledental.api.dto.response.receptionist;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.util.List;

// Số lịch đã đặt trên tổng số chỗ của từng giờ trong ngày, dùng cho biểu đồ cột dashboard lễ tân
@Getter
@Setter
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class ReceptionistHourlyCapacityResponse {
    private LocalDate workDate;
    private List<HourCapacity> hours;

    @Getter
    @Setter
    @Builder
    @AllArgsConstructor
    @NoArgsConstructor
    public static class HourCapacity {
        private int hour;
        private long booked;
        private long capacity;
    }
}
