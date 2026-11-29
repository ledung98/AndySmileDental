package com.andysmiledental.api.dto.response.booking;

import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

/**
 * Response trả về thông tin booking — dùng sau khi tạo booking thành công (bước 4)
 * và trong danh sách lịch sử booking của bệnh nhân.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BookingResponse {

    private String bookingId;
    private String bookingCode;

    // 0=CONSULTATION 1=FIRST_TREATMENT 2=FOLLOW_UP
    private Integer bookingType;
    private String bookingTypeName;

    // 0=PENDING 1=BOOKED 2=CHECKED_IN 3=IN_PROGRESS 4=DONE 5=CANCELLED 6=NO_SHOW
    private Integer bookingStatus;
    private String bookingStatusName;

    // 0=UNPAID 1=PAID
    private Integer paymentStatus;

    // 0=OFFLINE 1=VNPAY
    private Integer paymentMethod;

    // Thông tin lịch khám
    private String doctorScheduleId;
    private String doctorStaffId;
    private String doctorName;
    private String doctorAvatarUrl;
    private String serviceName;
    private LocalDate workDate;
    private LocalTime startTime;
    // Giờ kết thúc của khung, dùng cho trang thành công và Google Calendar
    private LocalTime endTime;
    private String roomName;

    // Thông tin bệnh nhân profile
    private String patientProfileId;
    private String patientName;

    private String note;
    private String cancelReason;

    // Ngày tái khám gợi ý — có giá trị khi booking được tạo tự động sau markSessionDone
    private LocalDate suggestedDate;

    private LocalDateTime bookedAt;
    private LocalDateTime checkedInAt;
    private LocalDateTime completedAt;
    private LocalDateTime cancelledAt;
    private LocalDateTime createdAt;
}

