package com.andysmiledental.api.dto.response.receptionist;

import lombok.Builder;
import lombok.Getter;

import java.time.LocalDate;
import java.time.LocalTime;

/**
 * Thông tin một slot lịch làm việc khả dụng cho luồng walk-in.
 * Lễ tân dùng để hiển thị danh sách slot, bệnh nhân chọn rồi lễ tân submit booking.
 * Khác với AvailableSlotResponse của patient: walk-in không lọc theo confirmStatus=CONFIRMED,
 * lễ tân có thể chọn cả slot SELF(0) vì biết bác sĩ đang hiện diện.
 */
@Getter
@Builder
public class WalkInAvailableSlotResponse {

    private String doctorScheduleId;
    private String doctorStaffId;
    private String doctorName;
    private String doctorAvatarUrl;
    private String departmentName;
    private LocalDate workDate;
    private LocalTime startTime;
    private LocalTime endTime;
    private Integer remainingSlots;
    private String roomName;
    private String serviceName;
    private Integer serviceId;

    // confirmStatus để lễ tân biết slot đã được admin duyệt chưa (0=SELF, 2=CONFIRMED)
    private Integer confirmStatus;
}
