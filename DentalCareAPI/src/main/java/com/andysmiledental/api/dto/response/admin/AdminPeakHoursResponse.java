package com.andysmiledental.api.dto.response.admin;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.util.List;

// Số lịch hẹn theo thứ trong tuần và giờ bắt đầu, dùng cho heatmap giờ cao điểm
@Getter
@Setter
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class AdminPeakHoursResponse {
    private int weeks;
    private LocalDate startDate;
    private LocalDate endDate;
    private List<Cell> cells;

    @Getter
    @Setter
    @Builder
    @AllArgsConstructor
    @NoArgsConstructor
    public static class Cell {
        // 1 = thứ Hai ... 7 = Chủ nhật
        private int dayOfWeek;
        private int hour;
        private long total;
        // Trung bình mỗi tuần trong khoảng thống kê
        private double average;
    }
}
