package com.andysmiledental.api.dto.response.admin;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.Setter;
import lombok.NoArgsConstructor;
import java.time.LocalDate;
import java.util.List;

@Getter
@Setter
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class AdminBookingTrendResponse {
    private int days;
    private List<DailyTrend> trends;

    @Getter
    @Setter
    @Builder
    @AllArgsConstructor
    @NoArgsConstructor
    public static class DailyTrend {
        private LocalDate date;
        private long done;
        private long cancelledOrNoShow;
        // Tách riêng huỷ (5) và không đến (6) cho biểu đồ cột chồng ba màu, giữ cancelledOrNoShow để tương thích
        private long cancelled;
        private long noShow;
        private long other;
    }
}
