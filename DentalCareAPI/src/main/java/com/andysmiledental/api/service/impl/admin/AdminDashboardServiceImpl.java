package com.andysmiledental.api.service.impl.admin;

import com.andysmiledental.api.dto.response.admin.DashboardResponse;
import com.andysmiledental.api.repository.BookingRepository;
import com.andysmiledental.api.repository.RatingRepository;
import com.andysmiledental.api.service.interfaces.admin.IAdminDashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class AdminDashboardServiceImpl implements IAdminDashboardService {

    private final BookingRepository bookingRepository;
    private final RatingRepository ratingRepository;

    // Lấy toàn bộ dữ liệu dashboard admin: tổng quan, biểu đồ 7 ngày, top khoa, top bác sĩ
    @Override
    public DashboardResponse getDashboard() {
        LocalDate today = LocalDate.now();
        int month = today.getMonthValue();
        int year = today.getYear();

        // Thống kê tổng quan hôm nay
        LocalDateTime startOfDay = today.atStartOfDay();
        LocalDateTime endOfDay = today.plusDays(1).atStartOfDay();
        long totalBookingsToday = bookingRepository.countBookingsToday(startOfDay, endOfDay);

        // Thống kê tổng booking tháng này
        long totalBookingsThisMonth = bookingRepository.countBookingsThisMonth(month, year);

        // Thống kê PAID vs UNPAID tháng này
        long paidCount = 0;
        long unpaidCount = 0;
        List<Object[]> paymentStats = bookingRepository.countPaymentStatusThisMonth(month, year);
        for (Object[] row : paymentStats) {
            int status = ((Number) row[0]).intValue();
            long count = ((Number) row[1]).longValue();
            if (status == 1) paidCount = count;       // 1 = PAID
            else unpaidCount += count;                 // 0 = UNPAID
        }

        // Biểu đồ 7 ngày gần nhất
        LocalDateTime from7DaysAgo = today.minusDays(6).atStartOfDay();
        List<Object[]> last7DaysRaw = bookingRepository.countBookingsLast7Days(from7DaysAgo);
        List<DashboardResponse.DailyBookingStat> last7Days = new ArrayList<>();
        for (Object[] row : last7DaysRaw) {
            String date = row[0].toString();           // DATE(created_at) trả về dạng yyyy-MM-dd
            long count = ((Number) row[1]).longValue();
            last7Days.add(DashboardResponse.DailyBookingStat.builder()
                    .date(date)
                    .count(count)
                    .build());
        }

        // Top khoa theo số booking tháng này
        List<Object[]> deptRaw = bookingRepository.countBookingsByDepartmentThisMonth(month, year);
        List<DashboardResponse.DepartmentStat> topDepartments = new ArrayList<>();
        for (Object[] row : deptRaw) {
            topDepartments.add(DashboardResponse.DepartmentStat.builder()
                    .departmentName((String) row[0])
                    .bookingCount(((Number) row[1]).longValue())
                    .build());
        }

        // Top bác sĩ theo rating trung bình tháng này
        List<Object[]> doctorRaw = ratingRepository.findTopDoctorsByRating(month, year);
        List<DashboardResponse.DoctorRatingStat> topDoctors = new ArrayList<>();
        for (Object[] row : doctorRaw) {
            topDoctors.add(DashboardResponse.DoctorRatingStat.builder()
                    .staffId((String) row[0])
                    .fullName((String) row[1])
                    .avatarUrl(row[2] != null ? (String) row[2] : null)
                    .averageRating(((Number) row[3]).doubleValue())
                    .totalRatings(((Number) row[4]).longValue())
                    .build());
        }

        return DashboardResponse.builder()
                .totalBookingsToday(totalBookingsToday)
                .totalBookingsThisMonth(totalBookingsThisMonth)
                .paidBookingsThisMonth(paidCount)
                .unpaidBookingsThisMonth(unpaidCount)
                .last7Days(last7Days)
                .topDepartments(topDepartments)
                .topDoctors(topDoctors)
                .build();
    }
}

