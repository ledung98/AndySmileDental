package com.andysmiledental.api.dto.request.booking;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class CancelBookingRequest {

    @NotBlank(message = "Lý do huỷ không được để trống")
    @Size(max = 500, message = "Lý do huỷ không được vượt quá 500 ký tự")
    private String cancelReason;
}

