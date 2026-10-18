package com.andysmiledental.api.service.interfaces.admin;

import com.andysmiledental.api.dto.response.admin.AdminReportResponse;

public interface IAdminReportService {

    // Lấy toàn bộ báo cáo tháng: tổng quan, theo khoa, theo bác sĩ, theo dịch vụ
    AdminReportResponse getMonthlyReport(int month, int year);
}
