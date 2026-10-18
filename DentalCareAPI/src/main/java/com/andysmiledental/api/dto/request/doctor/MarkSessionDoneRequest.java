package com.andysmiledental.api.dto.request.doctor;

import jakarta.validation.constraints.*;
import lombok.Data;

@Data
public class MarkSessionDoneRequest {

    // Ghi chú thực tế sau khi bác sĩ hoàn thành buổi khám
    @Size(max = 2000, message = "actualNotes tối đa 2000 ký tự")
    private String actualNotes;

    // Khoảng cách ngày đến buổi tái khám tiếp theo.
    // Bắt buộc nếu còn buổi tiếp theo, không có giá trị mặc định — bác sĩ phải chủ động chọn.
    @Min(value = 1, message = "nextSessionIntervalDays phải >= 1 ngày")
    @Max(value = 365, message = "nextSessionIntervalDays không được vượt quá 365 ngày")
    private Integer nextSessionIntervalDays;
}
