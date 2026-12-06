package com.andysmiledental.api.dto.response.booking;

import lombok.*;

import java.time.LocalDate;
import java.time.LocalTime;

/**
 * Một giờ khám còn chỗ của một bác sĩ, dùng cho khối "Lịch khám 7 ngày tới" ở trang bác sĩ.
 * Khác AvailableSlotResponse ở chỗ có serviceId để giao diện điền sẵn dịch vụ khi vào luồng đặt lịch.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DoctorUpcomingSlotResponse {

    private String doctorScheduleId;
    private String doctorStaffId;
    private String doctorName;
    private String doctorAvatarUrl;

    private Integer serviceId;
    private String serviceName;

    private LocalDate workDate;
    private LocalTime startTime;
    private LocalTime endTime;

    // Số chỗ còn lại = max_slots - current_slots
    private int remainingSlots;

    private String roomName;
}
