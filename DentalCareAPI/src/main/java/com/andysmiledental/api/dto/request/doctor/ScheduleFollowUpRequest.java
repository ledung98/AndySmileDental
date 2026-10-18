package com.andysmiledental.api.dto.request.doctor;

import jakarta.validation.constraints.*;
import lombok.Data;

@Data
public class ScheduleFollowUpRequest {

    // Khoảng cách tháng đến lần kiểm tra định kỳ: 1, 3, 6, hoặc 12 tháng
    @NotNull(message = "followUpIntervalMonths không được để trống")
    @Min(value = 1, message = "followUpIntervalMonths phải >= 1 tháng")
    @Max(value = 12, message = "followUpIntervalMonths tối đa 12 tháng")
    private Integer followUpIntervalMonths;

    // Lý do bác sĩ ghi khi hẹn kiểm tra định kỳ, lưu vào follow_up_notes của session cuối
    @Size(max = 2000, message = "followUpNotes tối đa 2000 ký tự")
    private String followUpNotes;
}
