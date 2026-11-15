package com.andysmiledental.api.dto.request.doctor;

import com.andysmiledental.api.constant.NoChargeReason;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class CompleteWithoutChargeRequest {

    @NotNull(message = "Lý do hoàn tất không thu là bắt buộc")
    private NoChargeReason reason;

    private String note;
}
