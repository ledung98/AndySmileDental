package com.andysmiledental.api.dto.response.admin;

import lombok.*;
import java.util.List;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class DashboardResponse {

    // Thống kê tổng quan
    private long totalBookingsToday;
    private long totalBookingsThisMonth;
    private long paidBookingsThisMonth;
    private long unpaidBookingsThisMonth;

    // Biểu đồ 7 ngày gần nhất
    private List<DailyBookingStat> last7Days;

    // Top khoa theo số booking tháng này
    private List<DepartmentStat> topDepartments;

    // Top bác sĩ theo rating trung bình tháng này
    private List<DoctorRatingStat> topDoctors;

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class DailyBookingStat {
        private String date;      // định dạng yyyy-MM-dd
        private long count;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class DepartmentStat {
        private String departmentName;
        private long bookingCount;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class DoctorRatingStat {
        private String staffId;
        private String fullName;
        private String avatarUrl;
        private double averageRating;
        private long totalRatings;
    }
}

