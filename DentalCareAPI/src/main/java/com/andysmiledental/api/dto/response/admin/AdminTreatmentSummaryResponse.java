package com.andysmiledental.api.dto.response.admin;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

// Tổng quan điều trị dài hạn: số kế hoạch đang theo, buổi sắp tới và quá hạn
@Getter
@Setter
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class AdminTreatmentSummaryResponse {
    private long activeBraces;
    private long activeImplant;
    private long activeOther;
    private long dueNext7Days;
    private long overdue;
    // Số kế hoạch ACTIVE còn tiền chưa thu và tổng số tiền còn lại (tổng tiền trừ đã thu), gồm cả các đợt chưa đến hạn
    private long outstandingPlans;
    private BigDecimal outstandingAmount;
    private List<UpcomingSession> sessions;

    @Getter
    @Setter
    @Builder
    @AllArgsConstructor
    @NoArgsConstructor
    public static class UpcomingSession {
        private String treatmentPlanId;
        private String patientCode;
        // 0=BRACES 1=IMPLANT 2=OTHER
        private Integer planType;
        private String planTitle;
        private Integer completedSessions;
        private Integer totalSessions;
        private LocalDate plannedDate;
        private boolean overdue;
        private BigDecimal totalAmount;
        private BigDecimal amountPaid;
    }
}
