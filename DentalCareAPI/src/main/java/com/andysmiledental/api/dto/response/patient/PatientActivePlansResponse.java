package com.andysmiledental.api.dto.response.patient;

import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class PatientActivePlansResponse {
    private List<ActivePlan> plans;

    @Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
    public static class ActivePlan {
        private String treatmentPlanId;
        private String patientName;
        private String planTitle;
        private int planType;
        private String doctorName;
        private int completedSessions;
        private int totalSessions;
        private BigDecimal amountPaid;
        private BigDecimal totalAmount;
        private LocalDate nextBookingDate;
    }
}
