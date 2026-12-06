package com.andysmiledental.api.service.interfaces.admin;

import com.andysmiledental.api.dto.response.admin.AdminActionItemsResponse;
import com.andysmiledental.api.dto.response.admin.AdminOperationsTodayResponse;
import com.andysmiledental.api.dto.response.admin.AdminOverviewResponse;
import com.andysmiledental.api.dto.response.admin.AdminPeakHoursResponse;
import java.time.LocalDate;
import com.andysmiledental.api.dto.response.admin.AdminPendingSummaryResponse;
import com.andysmiledental.api.dto.response.admin.AdminServiceRevenueResponse;
import com.andysmiledental.api.dto.response.admin.AdminTreatmentSummaryResponse;

public interface IAdminDashboardInsightService {

    // Lấy tình hình vận hành trong ngày: lịch hẹn theo trạng thái và phòng đang dùng.
    AdminOperationsTodayResponse getOperationsToday();

    // Lấy tổng số và tổng tiền hoá đơn đang chờ thu, kèm số hoá đơn chờ quá ngưỡng.
    AdminPendingSummaryResponse getPendingSummary();

    // Lấy số lịch hẹn theo thứ và giờ trong số tuần gần nhất cho heatmap giờ cao điểm.
    AdminPeakHoursResponse getPeakHours(int weeks);

    // Lấy doanh thu đã thu theo dịch vụ của tháng hiện tại.
    AdminServiceRevenueResponse getServiceRevenue(int limit);

    // Lấy tổng quan kế hoạch điều trị dài hạn và các buổi tái khám sắp tới.
    AdminTreatmentSummaryResponse getTreatmentSummary(int limit);

    // Lấy các đầu việc Admin cần xử lý ngay.
    AdminActionItemsResponse getActionItems();

    // Lấy tổng quan bốn chỉ số của kỳ [from, to] so với kỳ trước cùng số ngày, kèm xu hướng theo ngày.
    AdminOverviewResponse getOverview(LocalDate from, LocalDate to);
}
