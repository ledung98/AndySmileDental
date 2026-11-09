package com.andysmiledental.api.dto.response.doctor;

import lombok.Builder;
import lombok.Getter;
import java.time.LocalDate;
import java.util.List;

@Getter
@Builder
public class DoctorWeeklyStatsResponse {
    private final int weeks;
    private final List<Week> data;

    @Getter
    @Builder
    public static class Week {
        private final LocalDate startDate;
        private final LocalDate endDate;
        private final long done;
        private final long cancelledOrNoShow;
    }
}
