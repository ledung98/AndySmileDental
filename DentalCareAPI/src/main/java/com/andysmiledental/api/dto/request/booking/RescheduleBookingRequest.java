// DTO yêu cầu dời lịch tái khám: bệnh nhân chọn slot mới trong khung suggested_date +/- 7 ngày
package com.andysmiledental.api.dto.request.booking;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class RescheduleBookingRequest {

    // ID của slot mới bệnh nhân muốn chuyển sang
    @NotBlank(message = "Vui lòng chọn slot tái khám mới")
    private String newDoctorScheduleId;
}
