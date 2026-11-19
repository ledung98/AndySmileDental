package com.andysmiledental.api.dto.request.receptionist;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class CancelAfterCheckInRequest {

    @NotBlank(message = "Lý do rời hàng đợi là bắt buộc")
    @Size(max = 500, message = "Lý do không được vượt quá 500 ký tự")
    private String reason;
}
