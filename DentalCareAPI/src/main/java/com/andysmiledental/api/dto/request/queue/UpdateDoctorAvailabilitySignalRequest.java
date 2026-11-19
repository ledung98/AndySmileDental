package com.andysmiledental.api.dto.request.queue;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

/** Nhận số bệnh nhân bác sĩ có thể tiếp nhận thêm để cập nhật tín hiệu tạm cho lễ tân. */
@Getter
@Setter
public class UpdateDoctorAvailabilitySignalRequest {

    @NotNull(message = "Số bệnh nhân có thể tiếp nhận không được để trống")
    @Min(value = 1, message = "Số bệnh nhân có thể tiếp nhận phải lớn hơn 0")
    @Max(value = 10, message = "Số bệnh nhân có thể tiếp nhận không được vượt quá 10")
    private Integer availableSlots;
}
