package com.andysmiledental.api.dto.request.admin;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.*;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
public class CancelBookingByAdminRequest {

    @NotBlank(message = "Lý do huỷ không được để trống")
    @Size(max = 500, message = "Lý do huỷ không quá 500 ký tự")
    private String cancelReason;
}

