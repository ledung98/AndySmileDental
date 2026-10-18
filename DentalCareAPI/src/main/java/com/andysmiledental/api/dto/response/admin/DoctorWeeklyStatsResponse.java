package com.andysmiledental.api.dto.response.admin;

import lombok.*;

// Thống kê tuần của bác sĩ — dùng cho tab Tổng quan trang chi tiết bác sĩ
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class DoctorWeeklyStatsResponse {

    // Khoảng thời gian thống kê
    private String fromDate;
    private String toDate;

    // Lịch làm việc
    private double totalWorkHours;
    private int totalSchedules;
    private int workDays;

    // Booking theo trạng thái
    private long totalBookings;
    private long bookingPending;
    private long bookingConfirmed;
    private long bookingDone;
    private long bookingCancelled;
    private long bookingNoShow;
    private long bookingWaitingPayment;
}
