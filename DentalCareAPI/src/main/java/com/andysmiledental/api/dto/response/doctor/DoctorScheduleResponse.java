package com.andysmiledental.api.dto.response.doctor;

import lombok.Builder;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalTime;

@Getter
@Setter
@Builder
public class DoctorScheduleResponse {

    private String doctorScheduleId;

    // Thông tin bác sĩ
    private String doctorStaffId;
    private String doctorFullName;

    // Thông tin khoa của bác sĩ (lấy qua staff.department) — dùng để lọc/duyệt theo khoa
    private Integer departmentId;
    private String departmentName;

    // Thông tin dịch vụ
    private Integer serviceId;
    private String serviceName;

    // Thông tin phòng
    private Integer roomId;
    private String roomName;

    private LocalDate workDate;
    private LocalTime startTime;
    private LocalTime endTime;

    private Integer maxSlots;
    private Integer currentSlots;

    // 0=AVAILABLE 1=FULL 2=LOCKED 3=CANCELLED
    private Integer status;

    // 0=SELF 1=PENDING_CONFIRM 2=CONFIRMED 3=REJECTED
    private Integer confirmStatus;

    private String rejectReason;
    private boolean active;

    private Integer serviceType;
    private java.time.LocalDateTime createdAt;
    private java.time.LocalDateTime updatedAt;

}

