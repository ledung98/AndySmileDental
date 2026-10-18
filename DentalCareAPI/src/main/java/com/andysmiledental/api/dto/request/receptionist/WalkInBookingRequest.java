package com.andysmiledental.api.dto.request.receptionist;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;

/**
 * Dữ liệu để lễ tân tạo booking walk-in sau khi đã xác định được bệnh nhân.
 * Lễ tân chọn slot khả dụng rồi gắn vào patientProfileId đã có hoặc vừa tạo.
 * Booking walk-in set thẳng CHECKED_IN(2), không qua BOOKED.
 */
@Getter
@Setter
public class WalkInBookingRequest {

    @NotBlank(message = "Mã hồ sơ bệnh nhân không được để trống")
    private String patientProfileId;

    @NotBlank(message = "Mã slot lịch làm việc không được để trống")
    private String doctorScheduleId;

    private String note;
}
