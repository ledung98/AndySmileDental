package com.andysmiledental.api.dto.request.doctor;

import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class AcceptBookingRequest {

    // Lý do bắt buộc khi bác sĩ tiếp nhận bệnh nhân không đứng đầu hàng chờ (BR-16).
    @Size(max = 500, message = "Lý do tiếp nhận tối đa 500 ký tự")
    private String reason;
}
