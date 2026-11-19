package com.andysmiledental.api.dto.response.queue;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/** Trả thông tin tín hiệu tạm về khả năng tiếp nhận thêm bệnh nhân của bác sĩ. */
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DoctorAvailabilitySignalResponse {
    private String signalId;
    private String doctorStaffId;
    private String doctorName;
    private String roomName;
    private Integer availableSlots;
    private LocalDateTime updatedAt;
}
