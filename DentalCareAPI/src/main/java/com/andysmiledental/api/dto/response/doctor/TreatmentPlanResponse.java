package com.andysmiledental.api.dto.response.doctor;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
public class TreatmentPlanResponse {

    private String treatmentPlanId;
    private String bookingId;

    // Thông tin bệnh nhân
    private String patientProfileId;
    private String patientName;

    // Thông tin bác sĩ
    private String doctorStaffId;
    private String doctorName;

    // 0=BRACES 1=IMPLANT 2=OTHER
    private Integer planType;
    private String planTitle;
    private String description;

    private LocalDate startDate;
    private LocalDate endDate;

    // 0=ACTIVE 1=COMPLETED 2=CANCELLED 3=PAUSED
    private Integer status;

    private BigDecimal totalAmount;
    private BigDecimal initialDeposit;
    private BigDecimal monthlyPayment;
    private BigDecimal amountPaid;
    private Integer durationMonths;
    private LocalDate nextBookingDate;

    // Tổng số buổi và số buổi đã hoàn thành
    private Integer totalSessions;
    private Integer completedSessions;

    // Ghi chú tổng quan kế hoạch
    private String notes;

    // FE dùng flag này để biết hiển thị UI buổi cuối (toggle follow-up)
    private Boolean isClinicallyComplete;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    // Danh sách session (IMPLANT) hoặc payment schedule (BRACES)
    private List<TreatmentSessionResponse> sessions;
    private List<PaymentScheduleResponse> paymentSchedules;
}

