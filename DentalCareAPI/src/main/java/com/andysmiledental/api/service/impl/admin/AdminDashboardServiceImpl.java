package com.andysmiledental.api.service.impl.admin;

import com.andysmiledental.api.dto.response.admin.DashboardResponse;
import com.andysmiledental.api.dto.response.admin.AdminDashboardSummaryResponse;
import com.andysmiledental.api.dto.response.admin.AdminCompletionRateResponse;
import com.andysmiledental.api.dto.response.admin.AdminPatientSummaryResponse;
import com.andysmiledental.api.dto.response.admin.AdminRevenueSummaryResponse;
import com.andysmiledental.api.dto.response.admin.AdminTodaySummaryResponse;
import com.andysmiledental.api.dto.response.admin.AdminRevenueByMonthResponse;
import com.andysmiledental.api.dto.response.admin.AdminBookingTrendResponse;
import com.andysmiledental.api.dto.response.admin.AdminTopServicesResponse;
import com.andysmiledental.api.dto.response.admin.AdminBookingTypeDistributionResponse;
import com.andysmiledental.api.dto.response.admin.AdminTopDoctorsResponse;
import com.andysmiledental.api.dto.response.admin.AdminPendingInvoicesResponse;
import com.andysmiledental.api.dto.response.admin.AdminRecentActivityResponse;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.Invoice;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.repository.AccountRepository;
import com.andysmiledental.api.repository.BookingRepository;
import com.andysmiledental.api.repository.InvoiceRepository;
import com.andysmiledental.api.repository.PatientProfileRepository;
import com.andysmiledental.api.repository.RatingRepository;
import com.andysmiledental.api.service.interfaces.admin.IAdminDashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.data.domain.PageRequest;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Comparator;

@Service
@RequiredArgsConstructor
public class AdminDashboardServiceImpl implements IAdminDashboardService {

    private final BookingRepository bookingRepository;
    private final InvoiceRepository invoiceRepository;
    private final PatientProfileRepository patientProfileRepository;
    private final RatingRepository ratingRepository;
    private final AccountRepository accountRepository;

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

    // Tổng hợp bốn nhóm chỉ số chính của dashboard admin theo lịch hẹn và thời điểm thanh toán thực tế.
    @Override
    public AdminDashboardSummaryResponse getSummary() {
        AdminTodaySummaryResponse todaySummary = getTodaySummary();
        AdminRevenueSummaryResponse revenueSummary = getRevenueSummary();
        AdminPatientSummaryResponse patientSummary = getPatientSummary();
        AdminCompletionRateResponse completionRate = getCompletionRate();

        return AdminDashboardSummaryResponse.builder()
                .totalAppointmentsToday(todaySummary.getTotalAppointmentsToday())
                .checkedInAppointmentsToday(todaySummary.getCheckedInAppointmentsToday())
                .paidRevenueThisMonth(revenueSummary.getPaidRevenueThisMonth())
                .paidRevenueLastMonth(revenueSummary.getPaidRevenueLastMonth())
                .newPatientsThisMonth(patientSummary.getNewPatientsThisMonth())
                .newPatientsLastMonth(patientSummary.getNewPatientsLastMonth())
                .completedAppointmentsThisMonth(completionRate.getCompletedAppointmentsThisMonth())
                .eligibleAppointmentsThisMonth(completionRate.getEligibleAppointmentsThisMonth())
                .noShowAppointmentsThisMonth(completionRate.getNoShowAppointmentsThisMonth())
                .completionRate(completionRate.getCompletionRate())
                .build();
    }

    // Lấy số lịch đã được xếp slot và số lịch đã check-in trong ngày hiện tại.
    @Override
    public AdminTodaySummaryResponse getTodaySummary() {
        LocalDate today = LocalDate.now();
        return AdminTodaySummaryResponse.builder()
                .totalAppointmentsToday(bookingRepository.countScheduledBookingsByDate(today))
                .checkedInAppointmentsToday(bookingRepository.countCheckedInBookingsByDate(today))
                .build();
    }

    // Lấy doanh thu từ Invoice PAID theo paidAt của tháng hiện tại và tháng trước.
    @Override
    public AdminRevenueSummaryResponse getRevenueSummary() {
        LocalDate today = LocalDate.now();
        LocalDate firstDayOfThisMonth = today.withDayOfMonth(1);
        LocalDate firstDayOfNextMonth = firstDayOfThisMonth.plusMonths(1);
        LocalDate firstDayOfLastMonth = firstDayOfThisMonth.minusMonths(1);
        LocalDateTime startOfThisMonth = firstDayOfThisMonth.atStartOfDay();
        LocalDateTime startOfNextMonth = firstDayOfNextMonth.atStartOfDay();
        LocalDateTime startOfLastMonth = firstDayOfLastMonth.atStartOfDay();

        BigDecimal paidRevenueThisMonth = invoiceRepository.sumPaidRevenueByPaidAtRange(
                startOfThisMonth, startOfNextMonth);
        BigDecimal paidRevenueLastMonth = invoiceRepository.sumPaidRevenueByPaidAtRange(
                startOfLastMonth, startOfThisMonth);

        return AdminRevenueSummaryResponse.builder()
                .paidRevenueThisMonth(paidRevenueThisMonth == null ? BigDecimal.ZERO : paidRevenueThisMonth)
                .paidRevenueLastMonth(paidRevenueLastMonth == null ? BigDecimal.ZERO : paidRevenueLastMonth)
                .build();
    }

    // Lấy số hồ sơ bệnh nhân mới chưa bị xóa mềm của tháng hiện tại và tháng trước.
    @Override
    public AdminPatientSummaryResponse getPatientSummary() {
        LocalDate today = LocalDate.now();
        LocalDate firstDayOfThisMonth = today.withDayOfMonth(1);
        LocalDate firstDayOfNextMonth = firstDayOfThisMonth.plusMonths(1);
        LocalDate firstDayOfLastMonth = firstDayOfThisMonth.minusMonths(1);
        LocalDateTime startOfThisMonth = firstDayOfThisMonth.atStartOfDay();
        LocalDateTime startOfNextMonth = firstDayOfNextMonth.atStartOfDay();
        LocalDateTime startOfLastMonth = firstDayOfLastMonth.atStartOfDay();

        return AdminPatientSummaryResponse.builder()
                .newPatientsThisMonth(patientProfileRepository.countActiveProfilesCreatedBetween(
                        startOfThisMonth, startOfNextMonth))
                .newPatientsLastMonth(patientProfileRepository.countActiveProfilesCreatedBetween(
                        startOfLastMonth, startOfThisMonth))
                .build();
    }

    // Lấy tỷ lệ hoàn thành của lịch từ đầu tháng đến hết ngày hôm qua, không tính lịch đang diễn ra hôm nay.
    @Override
    public AdminCompletionRateResponse getCompletionRate() {
        LocalDate today = LocalDate.now();
        LocalDate firstDayOfThisMonth = today.withDayOfMonth(1);
        long eligibleAppointmentsThisMonth = bookingRepository.countNonPendingBookingsByWorkDateRange(
                firstDayOfThisMonth, today);
        long completedAppointmentsThisMonth = bookingRepository.countDoneBookingsByWorkDateRange(
                firstDayOfThisMonth, today);
        long noShowAppointmentsThisMonth = bookingRepository.countNoShowBookingsByWorkDateRange(
                firstDayOfThisMonth, today);
        double completionRate = eligibleAppointmentsThisMonth == 0
                ? 0D
                : (completedAppointmentsThisMonth * 100D) / eligibleAppointmentsThisMonth;

        return AdminCompletionRateResponse.builder()
                .completedAppointmentsThisMonth(completedAppointmentsThisMonth)
                .eligibleAppointmentsThisMonth(eligibleAppointmentsThisMonth)
                .noShowAppointmentsThisMonth(noShowAppointmentsThisMonth)
                .completionRate(completionRate)
                .build();
    }

    // Lấy tổng doanh thu PAID của từng tháng, luôn trả đủ mười hai tháng để biểu đồ không bị khuyết dữ liệu.
    @Override
    @Transactional(readOnly = true)
    public AdminRevenueByMonthResponse getRevenueByMonth(int year) {
        LocalDate firstDay = LocalDate.of(year, 1, 1);
        Map<Integer, BigDecimal> revenues = new HashMap<>();
        for (Object[] row : invoiceRepository.sumPaidRevenueGroupByMonth(
                firstDay.atStartOfDay(), firstDay.plusYears(1).atStartOfDay())) {
            revenues.put(((Number) row[0]).intValue(), (BigDecimal) row[1]);
        }

        List<AdminRevenueByMonthResponse.MonthlyRevenue> months = new ArrayList<>();
        for (int month = 1; month <= 12; month++) {
            months.add(AdminRevenueByMonthResponse.MonthlyRevenue.builder()
                    .month(month)
                    .revenue(revenues.getOrDefault(month, BigDecimal.ZERO))
                    .build());
        }
        return AdminRevenueByMonthResponse.builder().year(year).months(months).build();
    }

    // Lấy xu hướng theo ngày khám, gồm cả hôm nay vì đây là dữ liệu vận hành gần nhất chứ không phải tỷ lệ hoàn thành.
    // Nhóm other của hôm nay gồm mọi lịch chưa có kết quả cuối, không chỉ các ca bị treo.
    @Override
    @Transactional(readOnly = true)
    public AdminBookingTrendResponse getBookingTrend(int days) {
        LocalDate today = LocalDate.now();
        return buildBookingTrend(today.minusDays(days - 1L), today);
    }

    // Lấy xu hướng lịch hẹn theo ngày trong khoảng [from, to] cả hai đầu, tối đa 366 ngày.
    @Override
    @Transactional(readOnly = true)
    public AdminBookingTrendResponse getBookingTrendInRange(LocalDate from, LocalDate to) {
        if (from == null || to == null) {
            throw new BadRequestException("Cần truyền đủ cả from và to");
        }
        if (from.isAfter(to)) {
            throw new BadRequestException("Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc");
        }
        if (java.time.temporal.ChronoUnit.DAYS.between(from, to) + 1 > 366) {
            throw new BadRequestException("Khoảng thời gian tối đa 366 ngày");
        }
        return buildBookingTrend(from, to);
    }

    // Dựng chuỗi xu hướng theo ngày cho khoảng [startDate, endDate], ngày trống trả về 0.
    private AdminBookingTrendResponse buildBookingTrend(LocalDate startDate, LocalDate endDate) {
        int days = (int) (java.time.temporal.ChronoUnit.DAYS.between(startDate, endDate) + 1);
        Map<LocalDate, long[]> countsByDate = new HashMap<>();
        for (Object[] row : bookingRepository.countBookingsByWorkDateAndStatus(startDate, endDate)) {
            LocalDate date = (LocalDate) row[0];
            int status = ((Number) row[1]).intValue();
            long[] counts = countsByDate.computeIfAbsent(date, ignored -> new long[5]);
            long value = ((Number) row[2]).longValue();
            if (status == 4) {
                counts[0] += value;
            } else if (status == 5 || status == 6) {
                counts[1] += value;
                // Ô 3 đếm riêng huỷ, ô 4 đếm riêng không đến
                counts[status == 5 ? 3 : 4] += value;
            } else {
                counts[2] += value;
            }
        }

        List<AdminBookingTrendResponse.DailyTrend> trends = new ArrayList<>();
        for (int offset = 0; offset < days; offset++) {
            LocalDate date = startDate.plusDays(offset);
            long[] counts = countsByDate.getOrDefault(date, new long[5]);
            trends.add(AdminBookingTrendResponse.DailyTrend.builder()
                    .date(date).done(counts[0]).cancelledOrNoShow(counts[1])
                    .cancelled(counts[3]).noShow(counts[4]).other(counts[2]).build());
        }
        return AdminBookingTrendResponse.builder().days(days).trends(trends).build();
    }

    // Lấy top dịch vụ theo số booking được tạo trong tháng hiện tại.
    @Override
    @Transactional(readOnly = true)
    public AdminTopServicesResponse getTopServices(String month, int limit) {
        validateCurrentMonth(month);
        LocalDate today = LocalDate.now();
        List<AdminTopServicesResponse.TopService> services = bookingRepository.top5ServicesByBooking(
                        today.getMonthValue(), today.getYear(), PageRequest.of(0, limit))
                .stream()
                .map(row -> AdminTopServicesResponse.TopService.builder()
                        .serviceName((String) row[0])
                        .departmentName((String) row[1])
                        .bookingCount(((Number) row[2]).longValue())
                        .build())
                .toList();
        return AdminTopServicesResponse.builder()
                .month(today.getMonthValue()).year(today.getYear()).services(services).build();
    }

    // Lấy phân bổ năm nhóm UI, trong đó FOLLOW_UP lấy từ BookingType còn các nhóm khác lấy từ DentalService.serviceType.
    @Override
    @Transactional(readOnly = true)
    public AdminBookingTypeDistributionResponse getBookingTypeDistribution() {
        LocalDate today = LocalDate.now();
        LocalDate startOfMonth = today.withDayOfMonth(1);
        Map<String, Long> counts = new LinkedHashMap<>();
        for (String type : List.of("CONSULTATION", "SINGLE", "BRACES", "IMPLANT", "FOLLOW_UP")) {
            counts.put(type, 0L);
        }
        for (Object[] row : bookingRepository.countBookingTypesByCreatedAtRange(
                startOfMonth.atStartOfDay(), startOfMonth.plusMonths(1).atStartOfDay())) {
            int bookingType = ((Number) row[0]).intValue();
            int serviceType = ((Number) row[1]).intValue();
            String type = bookingType == 2 ? "FOLLOW_UP" : serviceTypeLabel(serviceType);
            counts.computeIfPresent(type, (ignored, count) -> count + ((Number) row[2]).longValue());
        }
        return AdminBookingTypeDistributionResponse.builder()
                .distributions(counts.entrySet().stream()
                        .map(entry -> AdminBookingTypeDistributionResponse.BookingTypeCount.builder()
                                .type(entry.getKey()).count(entry.getValue()).build())
                        .toList())
                .build();
    }

    // Lấy top bác sĩ theo doanh thu Invoice PAID trong tháng, sau đó bổ sung số buổi DONE và điểm đánh giá.
    @Override
    @Transactional(readOnly = true)
    public AdminTopDoctorsResponse getTopDoctors(String month, int limit) {
        validateCurrentMonth(month);
        LocalDate startOfMonth = LocalDate.now().withDayOfMonth(1);
        return buildTopDoctors(startOfMonth, startOfMonth.plusMonths(1), limit);
    }

    // Lấy top bác sĩ theo doanh thu PAID trong khoảng ngày [from, to], cả hai đầu đều được tính (tối đa 366 ngày).
    @Override
    @Transactional(readOnly = true)
    public AdminTopDoctorsResponse getTopDoctorsInRange(LocalDate from, LocalDate to, int limit) {
        if (from == null || to == null) {
            throw new BadRequestException("Cần truyền đủ cả from và to");
        }
        if (from.isAfter(to)) {
            throw new BadRequestException("Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc");
        }
        if (java.time.temporal.ChronoUnit.DAYS.between(from, to) + 1 > 366) {
            throw new BadRequestException("Khoảng thời gian tối đa 366 ngày");
        }
        return buildTopDoctors(from, to.plusDays(1), limit);
    }

    // Dựng bảng top bác sĩ cho khoảng [startOfMonth, startOfNextMonth) rồi bổ sung số buổi DONE và điểm đánh giá.
    private AdminTopDoctorsResponse buildTopDoctors(LocalDate startOfMonth, LocalDate startOfNextMonth, int limit) {
        List<Object[]> rawDoctors = invoiceRepository.findTopDoctorsByPaidRevenue(
                startOfMonth.atStartOfDay(), startOfNextMonth.atStartOfDay(), PageRequest.of(0, limit));
        List<String> staffIds = rawDoctors.stream().map(row -> (String) row[0]).toList();
        Map<String, Long> completedSessions = new HashMap<>();
        Map<String, Double> ratings = new HashMap<>();
        if (!staffIds.isEmpty()) {
            for (Object[] row : bookingRepository.countDoneBookingsByDoctorIdsAndWorkDateRange(
                    staffIds, startOfMonth, startOfNextMonth)) {
                completedSessions.put((String) row[0], ((Number) row[1]).longValue());
            }
            for (Object[] row : ratingRepository.findAverageRatingsByDoctorIds(staffIds)) {
                ratings.put((String) row[0], ((Number) row[1]).doubleValue());
            }
        }
        List<AdminTopDoctorsResponse.TopDoctor> doctors = rawDoctors.stream()
                .map(row -> AdminTopDoctorsResponse.TopDoctor.builder()
                        .staffId((String) row[0]).fullName((String) row[1]).avatarUrl((String) row[2])
                        .contributedRevenue((BigDecimal) row[3])
                        .completedSessions(completedSessions.getOrDefault((String) row[0], 0L))
                        .averageRating(ratings.get((String) row[0]))
                        .build())
                .toList();
        return AdminTopDoctorsResponse.builder()
                .month(startOfMonth.getMonthValue()).year(startOfMonth.getYear()).doctors(doctors).build();
    }

    // Lấy invoice PENDING gần nhất, dùng updatedAt là thời điểm chuyển từ DRAFT sang PENDING.
    @Override
    @Transactional(readOnly = true)
    public AdminPendingInvoicesResponse getPendingInvoices(int limit) {
        List<AdminPendingInvoicesResponse.PendingInvoice> invoices = invoiceRepository
                .findByStatusOrderByUpdatedAtDesc(1, PageRequest.of(0, limit)).stream()
                .map(invoice -> AdminPendingInvoicesResponse.PendingInvoice.builder()
                        .invoiceId(invoice.getInvoiceId())
                        .patientName(invoice.getBooking().getPatientProfile().getPatient().getFullName())
                        .doctorName(invoice.getBooking().getDoctorSchedule() == null ? null
                                : invoice.getBooking().getDoctorSchedule().getDoctor().getFullName())
                        .finalAmount(invoice.getFinalAmount()).pendingSince(invoice.getUpdatedAt()).build())
                .toList();
        return AdminPendingInvoicesResponse.builder().invoices(invoices).build();
    }

    // Ghép bốn nguồn hoạt động được yêu cầu, sắp theo thời điểm giảm dần và chỉ trả số phần tử cần thiết.
    @Override
    @Transactional(readOnly = true)
    public AdminRecentActivityResponse getRecentActivity(int limit) {
        int sourceLimit = Math.max(limit, 10);
        List<ActivityCandidate> candidates = new ArrayList<>();
        bookingRepository.findAllByOrderByCreatedAtDesc(PageRequest.of(0, sourceLimit)).forEach(booking ->
                candidates.add(new ActivityCandidate("BOOKING_CREATED",
                        "Lịch hẹn " + booking.getBookingCode() + " vừa được tạo", booking.getCreatedAt())));
        invoiceRepository.findByStatusOrderByPaidAtDesc(2, PageRequest.of(0, sourceLimit)).forEach(invoice ->
                candidates.add(new ActivityCandidate("INVOICE_PAID",
                        "Hóa đơn đã được thanh toán", invoice.getPaidAt())));
        accountRepository.findByLockedTrueAndDeletedFalseOrderByUpdatedAtDesc(PageRequest.of(0, sourceLimit)).forEach(account ->
                candidates.add(new ActivityCandidate("ACCOUNT_LOCKED", accountLockedDescription(account), account.getUpdatedAt())));
        bookingRepository.findByBookingStatusOrderByUpdatedAtDesc(6, PageRequest.of(0, sourceLimit)).forEach(booking ->
                candidates.add(new ActivityCandidate("NO_SHOW",
                        "Bệnh nhân không đến lịch hẹn " + booking.getBookingCode(), booking.getUpdatedAt())));
        List<AdminRecentActivityResponse.Activity> activities = candidates.stream()
                .filter(candidate -> candidate.occurredAt() != null)
                .sorted(Comparator.comparing(ActivityCandidate::occurredAt).reversed())
                .limit(limit)
                .map(candidate -> AdminRecentActivityResponse.Activity.builder()
                        .type(candidate.type()).description(candidate.description())
                        .occurredAt(candidate.occurredAt()).build())
                .toList();
        return AdminRecentActivityResponse.builder().activities(activities).build();
    }

    // Kiểm tra endpoint tháng hiện chỉ hỗ trợ giá trị current theo contract dashboard.
    private void validateCurrentMonth(String month) {
        if (!"current".equalsIgnoreCase(month)) {
            throw new BadRequestException("Tham số month hiện chỉ hỗ trợ giá trị current");
        }
    }

    // Chuyển ordinal loại dịch vụ hiện có trong entity thành nhãn năm nhóm của dashboard.
    private String serviceTypeLabel(int serviceType) {
        return switch (serviceType) {
            case 0 -> "SINGLE";
            case 1 -> "BRACES";
            case 2 -> "IMPLANT";
            case 3 -> "CONSULTATION";
            default -> "UNKNOWN";
        };
    }

    // Tạo mô tả có thể hiển thị khi account hiện đang ở trạng thái bị khóa.
    private String accountLockedDescription(Account account) {
        if (account.getStaff() != null) {
            return "Tài khoản nhân viên " + account.getStaff().getFullName() + " đã bị khóa";
        }
        return "Một tài khoản bệnh nhân đã bị khóa";
    }

    // Giữ dữ liệu hoạt động tạm thời trước khi hợp nhất và sắp xếp feed.
    private record ActivityCandidate(String type, String description, LocalDateTime occurredAt) {
    }
}

