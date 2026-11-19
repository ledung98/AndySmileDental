package com.andysmiledental.api.service.interfaces.shared;

import com.andysmiledental.api.dto.response.queue.QueueListResponse;

import java.time.LocalDate;

public interface IQueueQueryService {

    /** Lấy hàng chờ theo ngày và bác sĩ tùy chọn cho lễ tân. */
    QueueListResponse getReceptionistQueue(LocalDate date, String doctorStaffId);

    /** Lấy hàng chờ theo ngày của bác sĩ đang đăng nhập. */
    QueueListResponse getDoctorQueue(String doctorStaffId, LocalDate date);
}
