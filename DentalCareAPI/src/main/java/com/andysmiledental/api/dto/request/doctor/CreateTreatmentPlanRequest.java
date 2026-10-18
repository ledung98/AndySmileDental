package com.andysmiledental.api.dto.request.doctor;

import jakarta.validation.constraints.*;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

@Data
public class CreateTreatmentPlanRequest {

    // booking_id: plan chỉ tạo được khi booking IN_PROGRESS hoặc DONE và đã có MedicalRecord
    @NotBlank(message = "bookingId không được để trống")
    private String bookingId;

    // planType: 0=BRACES, 1=IMPLANT, 2=OTHER
    @NotNull(message = "planType không được để trống")
    @Min(value = 0, message = "planType không hợp lệ")
    @Max(value = 2, message = "planType không hợp lệ")
    private Integer planType;

    @NotBlank(message = "planTitle không được để trống")
    @Size(max = 255, message = "planTitle tối đa 255 ký tự")
    private String planTitle;

    @Size(max = 2000, message = "description tối đa 2000 ký tự")
    private String description;

    @NotNull(message = "startDate không được để trống")
    private LocalDate startDate;

    private LocalDate endDate;

    @NotNull(message = "totalAmount không được để trống")
    @DecimalMin(value = "0.0", inclusive = false, message = "totalAmount phải lớn hơn 0")
    private BigDecimal totalAmount;

    // Tiền cọc tối thiểu 5% tổng chi phí, validate ở service layer
    @NotNull(message = "initialDeposit không được để trống")
    @DecimalMin(value = "0.0", message = "initialDeposit không được âm")
    private BigDecimal initialDeposit;

    // BRACES only: phí hàng tháng
    private BigDecimal monthlyPayment;

    // BRACES only: số tháng — backend tự generate PaymentSchedule
    @Min(value = 1, message = "durationMonths phải >= 1")
    private Integer durationMonths;

    // Tổng số buổi điều trị trong kế hoạch, bắt buộc, validate > 0
    @NotNull(message = "totalSessions không được để trống")
    @Min(value = 1, message = "totalSessions phải ït nhất 1 buổi")
    private Integer totalSessions;

    // Ghi chú tổng quan kế hoạch (tùy chọn)
    @Size(max = 2000, message = "notes tối đa 2000 ký tự")
    private String notes;
}

