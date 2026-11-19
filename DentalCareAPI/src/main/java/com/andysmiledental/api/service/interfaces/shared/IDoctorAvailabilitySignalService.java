package com.andysmiledental.api.service.interfaces.shared;

import com.andysmiledental.api.dto.response.queue.DoctorAvailabilitySignalResponse;

import java.util.List;

public interface IDoctorAvailabilitySignalService {

    /** Lấy tín hiệu tiếp nhận hiện tại của bác sĩ trong ngày làm việc tại Việt Nam. */
    DoctorAvailabilitySignalResponse getDoctorSignal(String doctorStaffId);

    /** Tạo mới hoặc thay thế số chỗ bác sĩ có thể tiếp nhận bằng một giá trị tuyệt đối. */
    DoctorAvailabilitySignalResponse upsertDoctorSignal(String doctorStaffId, int availableSlots);

    /** Thu hồi tín hiệu tiếp nhận hiện tại của chính bác sĩ. */
    void clearDoctorSignal(String doctorStaffId);

    /** Lấy các tín hiệu còn hiệu lực trong ngày để lễ tân sắp xếp bệnh nhân. */
    List<DoctorAvailabilitySignalResponse> getReceptionistSignals();

    /** Hạ đúng tín hiệu mà lễ tân đã xử lý và từ chối xóa nếu bác sĩ vừa cập nhật tín hiệu mới. */
    void acknowledgeSignal(String signalId);
}
