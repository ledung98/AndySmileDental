package com.andysmiledental.api.dto.response.queue;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class QueueEntryResponse {
    private String queueEntryId;
    private String bookingId;
    private String bookingCode;
    private String patientId;
    private String patientCode;
    private String patientName;
    private String doctorId;
    private String doctorName;
    private String serviceName;
    private String roomName;
    private LocalDate queueDate;
    private Integer queueNumber;
    private Integer queuePosition;
    private LocalTime appointmentTime;
    private LocalTime appointmentEndTime;
    private LocalDateTime checkedInAt;
    private LocalDateTime enteredAt;
    private LocalDateTime calledAt;
    private boolean priority;
    private boolean late;
    private Integer lateMinutes;
    private boolean walkIn;
    private boolean eligibleForService;
    private Long bookingVersion;
}
