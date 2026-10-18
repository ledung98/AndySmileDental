package com.andysmiledental.api.dto.response.admin;

import lombok.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class BookingResponse {
    private String bookingId;
    private String bookingCode;

    // Thông tin bệnh nhân
    private String patientProfileId;
    private String patientId;  // ID bảng patient — dùng để navigate sang trang hồ sơ admin
    private String patientName;
    private String patientPhone;

    // Thông tin bác sĩ và lịch
    private String doctorName;
    private String serviceName;
    private LocalDate workDate;
    private LocalTime startTime;
    private LocalTime endTime;

    // Trạng thái
    private Integer bookingType;
    private String bookingTypeLabel;
    private Integer bookingStatus;
    private String bookingStatusLabel;
    private Integer paymentStatus;
    private String paymentStatusLabel;

    private String note;
    private String cancelReason;
    private String cancelledByName;

    private LocalDateTime bookedAt;
    private LocalDateTime checkedInAt;
    private LocalDateTime inProgressAt;
    private LocalDateTime completedAt;
    private LocalDateTime cancelledAt;
    private LocalDateTime createdAt;
}

