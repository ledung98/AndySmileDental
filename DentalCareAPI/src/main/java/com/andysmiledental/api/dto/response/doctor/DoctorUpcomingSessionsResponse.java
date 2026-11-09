package com.andysmiledental.api.dto.response.doctor;

import lombok.Builder;
import lombok.Getter;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

@Getter
@Builder
public class DoctorUpcomingSessionsResponse {
    private final List<Session> sessions;

    @Getter
    @Builder
    public static class Session {
        private final String treatmentPlanId;
        private final String patientName;
        private final Integer planType;
        private final Integer sessionOrder;
        private final Integer totalSessions;
        private final LocalDate scheduledDate;
        private final LocalTime startTime;
    }
}
