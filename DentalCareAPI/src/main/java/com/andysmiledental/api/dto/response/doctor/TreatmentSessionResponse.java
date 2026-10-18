package com.andysmiledental.api.dto.response.doctor;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Builder
public class TreatmentSessionResponse {

    private String treatmentSessionId;
    private String treatmentPlanId;
    private String bookingId;

    private String sessionLabel;
    private BigDecimal sessionFee;
    private Integer sessionOrder;
    private LocalDate plannedDate;

    // 0=PENDING 1=DONE 2=SKIPPED
    private Integer status;
    private String notes;

    // Các field mới Sprint 2
    private String plannedDescription;
    private String actualNotes;
    private Integer nextSessionIntervalDays;

    // bookingId của buổi tái khám được tạo tự động sau buổi này
    private String scheduledBookingId;
    private String followUpNotes;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}

