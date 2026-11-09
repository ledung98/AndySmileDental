package com.andysmiledental.api.dto.response.receptionist;

import lombok.*;
import java.time.LocalDate;
import java.util.List;

@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class ReceptionistPeakHoursResponse {
    private List<Day> data;

    @Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
    public static class Day {
        private LocalDate date;
        private long morning;
        private long afternoon;
        private long evening;
    }
}
