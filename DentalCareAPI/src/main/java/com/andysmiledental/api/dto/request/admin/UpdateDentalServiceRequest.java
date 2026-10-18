package com.andysmiledental.api.dto.request.admin;

import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;

@Getter
@Setter
public class UpdateDentalServiceRequest {

    @NotNull(message = "Khoa không được để trống")
    private Integer departmentId;

    @NotBlank(message = "Tên dịch vụ không được để trống")
    @Size(max = 255, message = "Tên dịch vụ tối đa 255 ký tự")
    private String serviceName;

    private String description;

    @Size(max = 500, message = "URL ảnh tối đa 500 ký tự")
    private String imageUrl;

    // 0=SINGLE 1=BRACES 2=IMPLANT 3=CONSULTATION
    @NotNull(message = "Loại dịch vụ không được để trống")
    @Min(value = 0, message = "Loại dịch vụ không hợp lệ")
    @Max(value = 3, message = "Loại dịch vụ không hợp lệ")
    private Integer serviceType;

    @NotNull(message = "Giá không được để trống")
    @DecimalMin(value = "0.0", message = "Giá phải >= 0")
    private BigDecimal price;

    @NotNull(message = "Thời gian không được để trống")
    @Min(value = 1, message = "Thời gian phải > 0 phút")
    private Integer durationMinutes;
}

