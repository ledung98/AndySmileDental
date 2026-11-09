package com.andysmiledental.api.dto.response.receptionist;

import lombok.*;
import java.time.LocalTime;
import java.util.List;

@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class ReceptionistTodayTimelineResponse {
    private List<Slot> slots;
    private List<ActionItem> urgentActions;

    @Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
    public static class Slot {
        private LocalTime startTime;
        private LocalTime endTime;
        private long bookingCount;
        private List<BookingItem> bookings;
    }

    @Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
    public static class BookingItem {
        private String bookingId;
        private String bookingCode;
        private String patientName;
        private String doctorName;
        private String serviceName;
        private int bookingStatus;
        private boolean overdue;
    }

    @Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
    public static class ActionItem {
        private String type;
        private String targetId;
        private String description;
        private LocalTime appointmentTime;
    }
}
