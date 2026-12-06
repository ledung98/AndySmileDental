package com.andysmiledental.api.dto.request.receptionist;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class LateRescheduleRequest {
    @NotBlank(message = "Vui lòng chọn khung giờ đích")
    private String targetScheduleId;
    private Boolean patientConsent;
    @Size(max = 255, message = "Lý do không được vượt quá 255 ký tự")
    private String reason;
    private Boolean extraSlot;
    private Boolean doctorAgreed;
}
