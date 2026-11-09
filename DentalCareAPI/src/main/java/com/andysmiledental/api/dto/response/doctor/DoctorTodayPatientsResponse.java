package com.andysmiledental.api.dto.response.doctor;

import lombok.Builder;
import lombok.Getter;
import java.time.LocalTime;
import java.util.List;

@Getter
@Builder
public class DoctorTodayPatientsResponse {
    private final List<Patient> patients;

    @Getter
    @Builder
    public static class Patient {
        private final String bookingId;
        private final String patientId;
        private final String patientCode;
        private final String patientName;
        private final LocalTime startTime;
        private final String serviceName;
        private final String roomName;
        private final Integer bookingType;
        private final Integer bookingStatus;
    }
}
