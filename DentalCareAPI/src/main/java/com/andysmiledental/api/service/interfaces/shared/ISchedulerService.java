package com.andysmiledental.api.service.interfaces.shared;

public interface ISchedulerService {
    // Job nhắc lịch hẹn ngày mai cho tất cả booking CONFIRMED
    void sendAppointmentReminders();

    // Job nhắc tái khám cho bệnh nhân có re_examination_date = hôm nay
    void sendTreatmentFollowUpReminders();

    // Job chuyển payment_schedule PENDING quá hạn thành OVERDUE, gửi notification nhắc nợ
    void markOverduePaymentSchedules();

    // Job chuyển booking CONFIRMED đã qua ngày khám sang NO_SHOW, tăng noshow_count, khoá tài khoản nếu đủ ngưỡng
    void markNoShowBookings();
}
