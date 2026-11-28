package com.andysmiledental.api.service.interfaces.doctor;

import com.andysmiledental.api.dto.response.doctor.*;

public interface IDoctorDashboardService {
    // Lấy các stat card vận hành và hiệu suất tháng của bác sĩ đang đăng nhập.
    DoctorTodayStatsResponse getTodayStats(String staffId);

    // Lấy danh sách bệnh nhân có lịch hôm nay theo thứ tự giờ khám.
    DoctorTodayPatientsResponse getTodayPatients(String staffId);

    // Lấy tóm tắt kế hoạch điều trị ACTIVE và lịch tái khám sắp đến.
    DoctorTreatmentSummaryResponse getTreatmentSummary(String staffId);

    // Lấy số lịch DONE, CANCELLED và NO_SHOW theo từng tuần gần nhất.
    DoctorWeeklyStatsResponse getWeeklyStats(String staffId, int weeks);

    // Lấy phân bổ loại booking trong tháng hiện tại của bác sĩ.
    DoctorServiceDistributionResponse getServiceDistribution(String staffId);

    // Lấy các buổi tái khám có lịch gần nhất trong số ngày được yêu cầu.
    DoctorUpcomingSessionsResponse getUpcomingSessions(String staffId, int days, int limit);

    // Lấy khung giờ hôm nay, việc còn dở và chỉ số cá nhân trong tháng của bác sĩ.
    DoctorInsightsResponse getInsights(String staffId);
}
