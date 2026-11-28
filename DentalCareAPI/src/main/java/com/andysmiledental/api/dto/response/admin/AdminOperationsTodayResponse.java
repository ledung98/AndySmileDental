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
}
