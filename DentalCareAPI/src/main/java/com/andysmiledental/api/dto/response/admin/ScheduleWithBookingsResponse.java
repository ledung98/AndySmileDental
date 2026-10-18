package com.andysmiledental.api.dto.response.admin;

import lombok.*;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

// Chi tiết một slot lịch làm việc kèm danh sách booking bên trong
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class ScheduleWithBookingsResponse {

    // Thông tin slot
    private String doctorScheduleId;
    private LocalDate workDate;
    private LocalTime startTime;
    private LocalTime endTime;
    private String roomName;
    private String serviceName;
    private int maxSlots;
    private int currentSlots;

    // 0=AVAILABLE 1=FULL 2=LOCKED 3=CANCELLED
    private int status;
    private String statusLabel;

    // 0=SELF 1=PENDING_CONFIRM 2=CONFIRMED 3=REJECTED
    private int confirmStatus;
    private String confirmStatusLabel;

    // Danh sách booking trong slot này
    private List<BookingInSlot> bookings;

    // Tổng hợp nhanh
    private long totalBookings;
    private long confirmedCount;
    private long cancelledCount;
    private long doneCount;

    // Booking rút gọn hiển thị trong drawer — không cần toàn bộ thông tin như BookingResponse
    @Getter @Setter
    @NoArgsConstructor @AllArgsConstructor
    @Builder
    public static class BookingInSlot {
        private String bookingId;
        private String bookingCode;
        private String patientName;
        private String patientPhone;
        private Integer bookingStatus;
        private String bookingStatusLabel;
        private Integer bookingType;
        private String bookingTypeLabel;
    }
}
