package com.andysmiledental.api.dto.response.doctor;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Builder
public class PaymentScheduleResponse {

    private String paymentScheduleId;
    private String treatmentPlanId;

    private LocalDate dueDate;
    private BigDecimal amount;
    private String sessionLabel;

    // 0=PENDING 1=PAID 2=OVERDUE
    private Integer status;
    private LocalDateTime paidAt;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}

