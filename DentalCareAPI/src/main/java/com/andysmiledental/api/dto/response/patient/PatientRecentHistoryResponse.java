package com.andysmiledental.api.dto.response.patient;

import lombok.*;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class PatientRecentHistoryResponse {
    private List<HistoryItem> bookings;

    @Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
    public static class HistoryItem {
        private String bookingId;
        private String bookingCode;
        private String patientName;
        private LocalDate workDate;
        private LocalTime startTime;
        private String doctorName;
        private String serviceName;
        private int bookingStatus;
    }
}
