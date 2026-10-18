package com.andysmiledental.api.dto.request.doctor;

import jakarta.validation.constraints.NotBlank;
import lombok.*;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
public class CreateServiceOrderRequest {

    @NotBlank(message = "bookingId không được để trống")
    private String bookingId;

    // Ghi chú tùy chọn bác sĩ gửi kèm cho thu ngân
    private String note;
}
