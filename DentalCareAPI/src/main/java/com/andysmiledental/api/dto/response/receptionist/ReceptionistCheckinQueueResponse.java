package com.andysmiledental.api.dto.response.receptionist;

import lombok.*;

@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class ReceptionistCheckinQueueResponse {
    private long waitingCheckIn;
    private long inProgress;
    private long walkInsToday;
    private double averageWalkInsPerDayThisWeek;
}
