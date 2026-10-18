package com.andysmiledental.api.dto.response.admin;

import lombok.*;
import java.util.List;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class AdminReportResponse {

    // Nhóm 1: Tổng quan tháng
    private long totalBookings;
    private long totalDone;
    private long totalCancelled;
    private long totalNoShow;
    private double revenueFromPaid;       // SUM price WHERE payment_status = PAID
    private double outstandingUnpaid;     // SUM price WHERE payment_status = UNPAID và status != CANCELLED
    private long newPatients;             // COUNT patient.created_at trong tháng

    // Nhóm 2: Theo khoa
    private List<DepartmentReportStat> byDepartment;

    // Nhóm 3: Theo bác sĩ
    private List<DoctorReportStat> byDoctor;

    // Nhóm 4a: Theo loại dịch vụ (ServiceType)
    private List<ServiceTypeStat> byServiceType;

    // Nhóm 4b: Top 5 dịch vụ theo tổng booking
    private List<TopServiceStat> top5ServicesByBooking;

    // Nhóm 4c: Top 5 dịch vụ theo số DONE
    private List<TopServiceStat> top5ServicesByDone;

    // --- Inner classes ---

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class DepartmentReportStat {
        private String departmentName;
        private long totalBookings;
        private long totalDone;
        private double revenueFromPaid;
        private double averageRating;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class DoctorReportStat {
        private String staffId;
        private String fullName;
        private String avatarUrl;
        private long totalBookings;
        private long totalDone;
        private long totalNoShow;
        private double averageRating;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class ServiceTypeStat {
        private String serviceType;   // tên enum: SINGLE, BRACES, IMPLANT, CONSULTATION
        private long count;
        private double percentage;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class TopServiceStat {
        private String serviceName;
        private String departmentName;
        private long count;
    }
}

