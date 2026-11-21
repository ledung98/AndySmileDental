package com.andysmiledental.api.dto.response.booking;

import lombok.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class BookingDetailResponse {

    // ── Booking core
    private String bookingId;
    private String bookingCode;
    // 0=PENDING 1=CONFIRMED 2=CHECKED_IN 3=IN_PROGRESS 4=DONE 5=CANCELLED 6=NO_SHOW
    private Integer bookingStatus;
    // 0=CONSULTATION 1=FIRST_TREATMENT 2=FOLLOW_UP
    private Integer bookingType;
    // 0=UNPAID 1=PAID
    private Integer paymentStatus;
    // 0=OFFLINE 1=VNPAY
    private Integer paymentMethod;
    private String note;
    private String cancelReason;

    // ── Timestamps
    private LocalDateTime bookedAt;
    private LocalDateTime checkedInAt;
    private LocalDateTime inProgressAt;
    private LocalDateTime completedAt;
    private LocalDateTime clinicalCompletedAt;
    private LocalDateTime cancelledAt;

    // ── Lịch khám (DoctorSchedule)
    private String doctorScheduleId;
    private LocalDate scheduledDate;
    private LocalTime startTime;
    private LocalTime endTime;

    // ── Dịch vụ & phòng
    private String serviceName;
    // serviceType: 0=SINGLE 1=BRACES 2=IMPLANT 3=CONSULTATION (lấy từ dental_service)
    private Integer serviceType;
    private String roomName;

    // ── Bác sĩ
    private String doctorId;
    private String doctorName;

    // ── Bệnh nhân
    private String patientProfileId;
    private String patientId;
    private String patientCode;
    private String patientName;
    private String patientPhone;

    // ── Thông tin y tế nhạy cảm (chỉ hiển thị khi IN_PROGRESS trở lên) ──
    private String allergyNote;
    private String medicalHistory;
}

