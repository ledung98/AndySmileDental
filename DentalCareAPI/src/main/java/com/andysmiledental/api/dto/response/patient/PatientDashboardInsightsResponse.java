package com.andysmiledental.api.dto.response.patient;

import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

// Dữ liệu bổ sung cho dashboard bệnh nhân v2: lịch đang ở phòng khám, việc cần làm, lời dặn và lịch theo hồ sơ.
@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class PatientDashboardInsightsResponse {
    private List<CurrentVisit> currentVisits;
    private List<PendingPayment> pendingPayments;
    private List<UnratedVisit> unratedVisits;
    private LatestAdvice latestAdvice;
    private List<ProfileSchedule> profiles;

    @Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
    public static class CurrentVisit {
        private String bookingId;
        private String bookingCode;
        private String patientName;
        private String serviceName;
        private String doctorName;
        private String roomName;
        private LocalTime startTime;
        private int bookingStatus;
        private LocalDateTime checkedInAt;
    }

    @Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
    public static class PendingPayment {
        private String bookingId;
        private String bookingCode;
        private String patientName;
        private String serviceName;
        private LocalDate workDate;
        private BigDecimal amount;
    }

    @Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
    public static class UnratedVisit {
        private String bookingId;
        private String bookingCode;
        private String patientName;
        private String serviceName;
        private String doctorName;
        private LocalDate workDate;
    }

    @Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
    public static class LatestAdvice {
        private String bookingId;
        private String patientName;
        private String doctorName;
        private String serviceName;
        private LocalDate workDate;
        private String conclusion;
        private String followUpNote;
        private LocalDate reExaminationDate;
        private boolean reExaminationBooked;
    }

    @Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
    public static class ProfileSchedule {
        private String patientProfileId;
        private String fullName;
        private Integer relationshipType;
        private boolean self;
        private String nextBookingId;
        private LocalDate nextWorkDate;
        private LocalTime nextStartTime;
        private String nextServiceName;
        private Integer nextBookingStatus;
        private LocalDate lastVisitDate;
    }
}
