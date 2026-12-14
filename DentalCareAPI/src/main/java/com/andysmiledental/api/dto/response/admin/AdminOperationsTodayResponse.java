package com.andysmiledental.api.dto.response.admin;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.List;

// Tình hình vận hành trong ngày cho dải "Vận hành hôm nay" của dashboard Admin
@Getter
@Setter
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class AdminOperationsTodayResponse {
    private long totalAppointments;
    // Đã đến phòng khám: CHECKED_IN, IN_PROGRESS, DONE, WAITING_PAYMENT
    private long arrived;
    private long inProgress;
    private long waitingPayment;
    private long noShow;
    private long cancelled;
    private List<String> roomsInUse;
    private long activeRooms;
    // Thời gian chờ trung bình từ check-in đến vào ghế của các ca hôm nay, tính bằng phút, null khi chưa có ca nào
    private Double avgWaitMinutes;
    // Thời gian khám trung bình từ vào ghế đến khi bác sĩ chốt chuyên môn của các ca hôm nay, null khi chưa có ca nào
    private Double avgExamMinutes;
    // Số bệnh nhân đang ở trạng thái đã check-in mà chờ quá ngưỡng phút
    private long longWaitCount;
    private int longWaitThresholdMinutes;
}
