package com.andysmiledental.api.service.interfaces.admin;

import com.andysmiledental.api.dto.response.admin.DashboardResponse;
import com.andysmiledental.api.dto.response.admin.AdminDashboardSummaryResponse;
import com.andysmiledental.api.dto.response.admin.AdminTodaySummaryResponse;
import com.andysmiledental.api.dto.response.admin.AdminRevenueSummaryResponse;
import com.andysmiledental.api.dto.response.admin.AdminPatientSummaryResponse;
import com.andysmiledental.api.dto.response.admin.AdminCompletionRateResponse;
import com.andysmiledental.api.dto.response.admin.AdminRevenueByMonthResponse;
import com.andysmiledental.api.dto.response.admin.AdminBookingTrendResponse;
import com.andysmiledental.api.dto.response.admin.AdminTopServicesResponse;
import com.andysmiledental.api.dto.response.admin.AdminBookingTypeDistributionResponse;
import com.andysmiledental.api.dto.response.admin.AdminTopDoctorsResponse;
import com.andysmiledental.api.dto.response.admin.AdminPendingInvoicesResponse;
import com.andysmiledental.api.dto.response.admin.AdminRecentActivityResponse;

public interface IAdminDashboardService {
    // Lấy toàn bộ dữ liệu dashboard admin
    DashboardResponse getDashboard();

    // Lấy bốn nhóm chỉ số chính của dashboard admin.
    AdminDashboardSummaryResponse getSummary();

    // Lấy số liệu lịch hẹn và check-in trong ngày cho stat card Admin.
    AdminTodaySummaryResponse getTodaySummary();

    // Lấy doanh thu Invoice PAID của tháng hiện tại và tháng trước cho stat card Admin.
    AdminRevenueSummaryResponse getRevenueSummary();

    // Lấy số hồ sơ bệnh nhân mới của tháng hiện tại và tháng trước cho stat card Admin.
    AdminPatientSummaryResponse getPatientSummary();

    // Lấy tỷ lệ hoàn thành và no-show của lịch đã qua ngày hôm nay cho stat card Admin.
    AdminCompletionRateResponse getCompletionRate();

    // Lấy doanh thu PAID theo từng tháng của năm được chọn.
    AdminRevenueByMonthResponse getRevenueByMonth(int year);

    // Lấy xu hướng lịch hẹn theo trạng thái trong số ngày gần nhất.
    AdminBookingTrendResponse getBookingTrend(int days);

    // Lấy xu hướng lịch hẹn theo trạng thái trong khoảng ngày [from, to] cả hai đầu.
    AdminBookingTrendResponse getBookingTrendInRange(java.time.LocalDate from, java.time.LocalDate to);

    // Lấy danh sách dịch vụ có số booking nhiều nhất của tháng hiện tại.
    AdminTopServicesResponse getTopServices(String month, int limit);

    // Lấy phân bổ booking theo năm loại phục vụ biểu đồ donut.
    AdminBookingTypeDistributionResponse getBookingTypeDistribution();

    // Lấy bác sĩ đóng góp doanh thu PAID nhiều nhất trong tháng hiện tại.
    AdminTopDoctorsResponse getTopDoctors(String month, int limit);

    // Lấy bác sĩ đóng góp doanh thu PAID nhiều nhất trong khoảng ngày [from, to] (cả hai đầu).
    AdminTopDoctorsResponse getTopDoctorsInRange(java.time.LocalDate from, java.time.LocalDate to, int limit);

    // Lấy danh sách invoice PENDING gần nhất cho bảng chờ thu.
    AdminPendingInvoicesResponse getPendingInvoices(int limit);

    // Lấy feed các hoạt động gần nhất đã được dashboard quy định.
    AdminRecentActivityResponse getRecentActivity(int limit);
}
