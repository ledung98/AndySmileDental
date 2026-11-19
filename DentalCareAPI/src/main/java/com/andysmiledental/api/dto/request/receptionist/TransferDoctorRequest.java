package com.andysmiledental.api.dto.request.receptionist;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class TransferDoctorRequest {

    @NotBlank(message = "Vui lòng chọn lịch bác sĩ đích")
    private String targetScheduleId;

    @NotNull(message = "Vui lòng xác nhận ý kiến bệnh nhân")
    @AssertTrue(message = "Chỉ có thể chuyển bác sĩ khi bệnh nhân đã đồng ý")
    private Boolean patientConsent;

    @NotBlank(message = "Vui lòng nhập lý do chuyển bác sĩ")
    private String reason;
}
