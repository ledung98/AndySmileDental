package com.andysmiledental.api.dto.request.booking;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import lombok.*;

/**
 * Request gửi lên khi bệnh nhân xác nhận đặt lịch (bước 4 booking flow).
 * - doctorScheduleId: null nếu booking_type=CONSULTATION (hệ thống tự assign)
 * - serviceId: bắt buộc để xác định dịch vụ và validate CONSULTATION auto-assign
 * - workDate: bắt buộc khi CONSULTATION để tìm slot trong ngày bệnh nhân muốn
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CreateBookingRequest {

    // Null nếu booking_type = CONSULTATION (hệ thống tự gán bác sĩ)
    private String doctorScheduleId;

    @NotBlank(message = "Vui lòng chọn hồ sơ bệnh nhân")
    private String patientProfileId;

    @NotNull(message = "Vui lòng chọn dịch vụ")
    private Integer serviceId;

    // Bắt buộc khi CONSULTATION để auto-assign slot trong ngày
    @Pattern(regexp = "^\\d{4}-\\d{2}-\\d{2}$", message = "workDate phải đúng định dạng yyyy-MM-dd")
    private String workDate;

    // 0=CONSULTATION 1=FIRST_TREATMENT 2=FOLLOW_UP
    @NotNull(message = "Vui lòng chọn loại booking")
    private Integer bookingType;

    private String note;
}

