package com.andysmiledental.api.service.interfaces.receptionist;

import com.andysmiledental.api.dto.response.receptionist.*;

public interface IReceptionistDashboardService {
    // Lấy số liệu hàng đợi check-in, đang khám và walk-in hôm nay.
    ReceptionistCheckinQueueResponse getCheckinQueue();

    // Lấy số lượng và tổng tiền invoice đang chờ thu.
    ReceptionistCashierSummaryResponse getCashierSummary();

    // Lấy timeline lịch hẹn hôm nay và tối đa năm việc cần xử lý ngay.
    ReceptionistTodayTimelineResponse getTodayTimeline();

    // Lấy số lịch hoàn thành và không đến trong bảy ngày gần nhất.
    ReceptionistWeeklyTrendResponse getWeeklyTrend();

    // Lấy phân bổ lịch theo buổi sáng, chiều, tối trong bảy ngày gần nhất.
    ReceptionistPeakHoursResponse getPeakHours();

    // Lấy danh sách invoice PENDING lâu nhất để lễ tân thu tiền.
    ReceptionistPendingInvoicesResponse getPendingInvoices(int limit);

    // Lấy số lịch đã đặt và tổng số chỗ theo từng giờ của ngày hôm nay.
    ReceptionistHourlyCapacityResponse getHourlyCapacity();
}
