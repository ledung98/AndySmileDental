package com.andysmiledental.api.dto.response.doctor;

import lombok.Builder;
import lombok.Getter;
import java.time.LocalDate;
import java.time.LocalDateTime;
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
        // Bổ sung cho dashboard v2: giờ kết thúc khung, các mốc thời gian và lưu ý lâm sàng của bệnh nhân
        private final LocalTime endTime;
        private final LocalDate dateOfBirth;
        private final String allergyNote;
        private final String medicalHistory;
        private final LocalDateTime checkedInAt;
        private final LocalDateTime inProgressAt;
        private final LocalDateTime completedAt;
    }
}
