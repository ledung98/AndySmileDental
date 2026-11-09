package com.andysmiledental.api.dto.response.patient;

import lombok.*;
import java.time.LocalDate;
import java.time.LocalTime;

@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class PatientNextBookingResponse {
    private NextBooking nextBooking;
    private long completedVisits;
    private long activeTreatmentPlans;
    private Long daysUntilNextBooking;

    @Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
    public static class NextBooking {
        private String bookingId;
        private String bookingCode;
        private String patientName;
        private String doctorName;
        private String doctorAvatarUrl;
        private String serviceName;
        private LocalDate workDate;
        private LocalTime startTime;
        private LocalTime endTime;
        private String roomName;
        private int bookingStatus;
        private boolean cancellable;
    }
}
