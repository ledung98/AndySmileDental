package com.andysmiledental.api.dto.response.booking;

import lombok.*;

import java.time.LocalDate;
import java.time.LocalTime;

/**
 * Response trả về thông tin 1 slot bác sĩ cho bệnh nhân chọn ở bước 3 booking flow.
 * Chỉ trả slot có confirm_status=CONFIRMED, status=AVAILABLE, current_slots < max_slots.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AvailableSlotResponse {

    private String doctorScheduleId;
    private String doctorStaffId;
    private String doctorName;
    private String doctorAvatarUrl;

    private LocalDate workDate;
    private LocalTime startTime;
    // Giờ kết thúc để giao diện hiện "08:00 đến 08:30"
    private LocalTime endTime;

    // Số chỗ còn lại = max_slots - current_slots
    private int remainingSlots;

    private String roomName;
    private String serviceName;
}

