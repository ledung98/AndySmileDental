package com.andysmiledental.api.service.impl.admin;

import com.andysmiledental.api.constant.ServiceType;
import com.andysmiledental.api.dto.response.admin.AdminReportResponse;
import com.andysmiledental.api.repository.BookingRepository;
import com.andysmiledental.api.repository.PatientRepository;
import com.andysmiledental.api.repository.RatingRepository;
import com.andysmiledental.api.service.interfaces.admin.IAdminReportService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class AdminReportServiceImpl implements IAdminReportService {

    private final BookingRepository bookingRepository;
    private final RatingRepository ratingRepository;
    private final PatientRepository patientRepository;

    // Lấy toàn bộ báo cáo tháng: tổng quan, theo khoa, theo bác sĩ, theo dịch vụ
    @Override
    public AdminReportResponse getMonthlyReport(int month, int year) {
        return AdminReportResponse.builder()
                .totalBookings(buildTotalBookings(month, year))
                .totalDone(bookingRepository.countByStatusInMonth(4, month, year))
                .totalCancelled(bookingRepository.countByStatusInMonth(5, month, year))
                .totalNoShow(bookingRepository.countByStatusInMonth(6, month, year))
                .revenueFromPaid(bookingRepository.sumRevenuePaidInMonth(month, year))
                .outstandingUnpaid(bookingRepository.sumOutstandingUnpaidInMonth(month, year))
                .newPatients(patientRepository.countNewPatientsInMonth(month, year))
                .byDepartment(buildDepartmentStats(month, year))
                .byDoctor(buildDoctorStats(month, year))
                .byServiceType(buildServiceTypeStats(month, year))
                .top5ServicesByBooking(buildTop5ByBooking(month, year))
                .top5ServicesByDone(buildTop5ByDone(month, year))
                .build();
    }

    // Đếm tổng booking trong tháng (tất cả trạng thái)
    private long buildTotalBookings(int month, int year) {
        // Cộng tất cả status: PENDING(0) + CONFIRMED(1) + CHECKED_IN(2) + IN_PROGRESS(3)
        // + DONE(4) + CANCELLED(5) + NO_SHOW(6)
        long total = 0;
        for (int status = 0; status <= 6; status++) {
            total += bookingRepository.countByStatusInMonth(status, month, year);
        }
        return total;
    }

    // Xây dựng thống kê theo khoa: kết hợp dữ liệu booking và rating
    private List<AdminReportResponse.DepartmentReportStat> buildDepartmentStats(int month, int year) {
        List<Object[]> bookingRows = bookingRepository.reportByDepartment(month, year);
        List<Object[]> ratingRows = ratingRepository.avgRatingByDepartment(month, year);

        // Map departmentName -> avgRating để join nhanh
        Map<String, Double> ratingMap = new HashMap<>();
        for (Object[] row : ratingRows) {
            String deptName = (String) row[0];
            double avg = row[1] != null ? ((Number) row[1]).doubleValue() : 0.0;
            ratingMap.put(deptName, avg);
        }

        List<AdminReportResponse.DepartmentReportStat> result = new ArrayList<>();
        for (Object[] row : bookingRows) {
            String deptName = (String) row[0];
            long total = ((Number) row[1]).longValue();
            long done = row[2] != null ? ((Number) row[2]).longValue() : 0L;
            double revenue = row[3] != null ? ((Number) row[3]).doubleValue() : 0.0;
            double avgRating = ratingMap.getOrDefault(deptName, 0.0);

            result.add(AdminReportResponse.DepartmentReportStat.builder()
                    .departmentName(deptName)
                    .totalBookings(total)
                    .totalDone(done)
                    .revenueFromPaid(revenue)
                    .averageRating(avgRating)
                    .build());
        }
        return result;
    }

    // Xây dựng thống kê theo bác sĩ: kết hợp dữ liệu booking và rating
    private List<AdminReportResponse.DoctorReportStat> buildDoctorStats(int month, int year) {
        List<Object[]> bookingRows = bookingRepository.reportByDoctor(month, year);
        List<Object[]> ratingRows = ratingRepository.findTopDoctorsByRating(month, year);

        // Map staffId -> avgRating
        Map<String, Double> ratingMap = new HashMap<>();
        for (Object[] row : ratingRows) {
            String staffId = (String) row[0];
            double avg = row[3] != null ? ((Number) row[3]).doubleValue() : 0.0;
            ratingMap.put(staffId, avg);
        }

        List<AdminReportResponse.DoctorReportStat> result = new ArrayList<>();
        for (Object[] row : bookingRows) {
            String staffId = (String) row[0];
            String fullName = (String) row[1];
            String avatarUrl = (String) row[2];
            long total = ((Number) row[3]).longValue();
            long done = row[4] != null ? ((Number) row[4]).longValue() : 0L;
            long noShow = row[5] != null ? ((Number) row[5]).longValue() : 0L;
            double avgRating = ratingMap.getOrDefault(staffId, 0.0);

            result.add(AdminReportResponse.DoctorReportStat.builder()
                    .staffId(staffId)
                    .fullName(fullName)
                    .avatarUrl(avatarUrl)
                    .totalBookings(total)
                    .totalDone(done)
                    .totalNoShow(noShow)
                    .averageRating(avgRating)
                    .build());
        }
        return result;
    }

    // Xây dựng thống kê theo ServiceType, tính tỷ lệ phần trăm mỗi loại
    private List<AdminReportResponse.ServiceTypeStat> buildServiceTypeStats(int month, int year) {
        List<Object[]> rows = bookingRepository.countByServiceTypeInMonth(month, year);

        // Tính tổng để ra phần trăm
        long grandTotal = rows.stream()
                .mapToLong(r -> ((Number) r[1]).longValue())
                .sum();

        List<AdminReportResponse.ServiceTypeStat> result = new ArrayList<>();
        for (Object[] row : rows) {
            int typeOrdinal = ((Number) row[0]).intValue();
            long count = ((Number) row[1]).longValue();
            double pct = grandTotal > 0 ? Math.round((count * 100.0 / grandTotal) * 10.0) / 10.0 : 0.0;

            // Chuyển ordinal sang tên enum
            String typeName = switch (typeOrdinal) {
                case 0 -> "SINGLE";
                case 1 -> "BRACES";
                case 2 -> "IMPLANT";
                case 3 -> "CONSULTATION";
                default -> "UNKNOWN";
            };

            result.add(AdminReportResponse.ServiceTypeStat.builder()
                    .serviceType(typeName)
                    .count(count)
                    .percentage(pct)
                    .build());
        }
        return result;
    }

    // Lấy top 5 dịch vụ theo tổng booking
    private List<AdminReportResponse.TopServiceStat> buildTop5ByBooking(int month, int year) {
        List<Object[]> rows = bookingRepository.top5ServicesByBooking(month, year, PageRequest.of(0, 5));
        return mapToTopServiceStats(rows);
    }

    // Lấy top 5 dịch vụ theo số booking DONE
    private List<AdminReportResponse.TopServiceStat> buildTop5ByDone(int month, int year) {
        List<Object[]> rows = bookingRepository.top5ServicesByDone(month, year, PageRequest.of(0, 5));
        return mapToTopServiceStats(rows);
    }

    // Map Object[] từ query sang TopServiceStat
    private List<AdminReportResponse.TopServiceStat> mapToTopServiceStats(List<Object[]> rows) {
        List<AdminReportResponse.TopServiceStat> result = new ArrayList<>();
        for (Object[] row : rows) {
            result.add(AdminReportResponse.TopServiceStat.builder()
                    .serviceName((String) row[0])
                    .departmentName((String) row[1])
                    .count(((Number) row[2]).longValue())
                    .build());
        }
        return result;
    }
}


