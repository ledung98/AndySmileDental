package com.andysmiledental.api.dto.request.receptionist;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;

/**
 * Request body cho endpoint dời lịch khẩn cấp của lễ tân.
 * Lễ tân chọn slot mới (cùng ngày cùng bác sĩ) cho bệnh nhân đến trễ.
 */
@Getter
@Setter
public class EmergencyRescheduleRequest {

    // ID của slot mới bệnh nhân sẽ được dời sang
    @NotBlank(message = "Vui lòng chọn slot mới")
    private String newDoctorScheduleId;

    // Lý do dời lịch — bắt buộc để ghi vào lịch sử trạng thái booking
    @NotBlank(message = "Vui lòng nhập lý do dời lịch")
    private String reason;
}
