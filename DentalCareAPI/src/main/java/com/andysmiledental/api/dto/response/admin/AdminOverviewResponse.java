package com.andysmiledental.api.dto.response.admin;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/* Tổng quan kỳ này so với kỳ trước cho dashboard Admin, kèm chuỗi xu hướng theo ngày của kỳ này. */
@Getter
@Setter
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class AdminOverviewResponse {
    private LocalDate from;
    private LocalDate to;
    private LocalDate previousFrom;
    private LocalDate previousTo;
    private Period current;
    private Period previous;
    private Change change;
    private List<DailyPoint> trend;

    /* Bốn chỉ số của một kỳ. Tỉ lệ tính theo phần trăm, làm tròn một chữ số thập phân. */
    @Getter
    @Setter
    @Builder
    @AllArgsConstructor
    @NoArgsConstructor
    public static class Period {
        private BigDecimal revenue;
        private long completedVisits;
        // Số lịch đã có kết quả cuối (hoàn tất, hủy, không đến), mẫu số của hai tỉ lệ
        private long finalizedBookings;
        private double completionRate;
        private double lostRate;
        // Số hồ sơ bệnh nhân mới tạo trong kỳ
        private long newPatients;
    }

    /* Phần trăm thay đổi tương đối so với kỳ trước, null khi kỳ trước bằng 0. */
    @Getter
    @Setter
    @Builder
    @AllArgsConstructor
    @NoArgsConstructor
    public static class Change {
        private Double revenue;
        private Double completedVisits;
        private Double completionRate;
        private Double lostRate;
        private Double newPatients;
    }

    /* Một điểm trên biểu đồ đường: doanh thu thu được và số lượt khám hoàn tất của một ngày. */
    @Getter
    @Setter
    @Builder
    @AllArgsConstructor
    @NoArgsConstructor
    public static class DailyPoint {
        private LocalDate date;
        private BigDecimal revenue;
        private long completedVisits;
    }
}
