package com.andysmiledental.api.service.impl.admin;

import com.andysmiledental.api.dto.response.admin.AdminActionItemsResponse;
import com.andysmiledental.api.dto.response.admin.AdminDoctorProductivityResponse;
import com.andysmiledental.api.dto.response.admin.AdminForwardCapacityResponse;
import com.andysmiledental.api.dto.response.admin.AdminOperationsTodayResponse;
import com.andysmiledental.api.dto.response.admin.AdminOverviewResponse;
import com.andysmiledental.api.dto.response.admin.AdminPeakHoursResponse;
import com.andysmiledental.api.dto.response.admin.AdminQualitySummaryResponse;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.dto.response.admin.AdminPendingSummaryResponse;
import com.andysmiledental.api.dto.response.admin.AdminServiceRevenueResponse;
import com.andysmiledental.api.dto.response.admin.AdminTreatmentSummaryResponse;
import com.andysmiledental.api.entity.TreatmentPlan;
import com.andysmiledental.api.entity.TreatmentSession;
import com.andysmiledental.api.repository.AdminDashboardInsightRepository;
import com.andysmiledental.api.repository.InvoiceRepository;
import com.andysmiledental.api.repository.PatientProfileRepository;
import com.andysmiledental.api.service.interfaces.admin.IAdminDashboardInsightService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class AdminDashboardInsightServiceImpl implements IAdminDashboardInsightService {

    private final AdminDashboardInsightRepository insightRepository;
    private final InvoiceRepository invoiceRepository;
    private final PatientProfileRepository patientProfileRepository;

    // Số ngày tối đa của một kỳ tổng quan (một năm nhuận)
    private static final int MAX_OVERVIEW_DAYS = 366;

    // Số giờ một hoá đơn PENDING được coi là chờ quá lâu, cấu hình trong application.properties
    @Value("${dashboard.pending-invoice-overdue-hours:2}")
    private int pendingInvoiceOverdueHours;

    // Số phút chờ khám quá ngưỡng này thì tính là chờ lâu, cấu hình trong application.properties
    @Value("${dashboard.long-wait-minutes:15}")
    private int longWaitMinutes;

    // Số ngày tối đa của biểu đồ lấp đầy lịch sắp tới
    private static final int MAX_FORWARD_DAYS = 14;

    // Đánh giá từ mức này trở xuống (1 đến 2 sao) tính là đánh giá thấp
    private static final int LOW_RATING_MAX_SCORE = 2;

    // Đếm lịch hẹn hôm nay theo trạng thái và lấy danh sách phòng đang có ca khám.
    @Override
    @Transactional(readOnly = true)
    public AdminOperationsTodayResponse getOperationsToday() {
        LocalDate today = LocalDate.now();
        long total = 0;
        long arrived = 0;
        long inProgress = 0;
        long waitingPayment = 0;
        long noShow = 0;
        long cancelled = 0;
        for (Object[] row : insightRepository.countBookingsByStatusOnDate(today)) {
            int status = ((Number) row[0]).intValue();
            long count = ((Number) row[1]).longValue();
            // PENDING (0) chưa chốt slot nên không tính vào tổng lịch hẹn trong ngày
            if (status != 0) total += count;
            if (status == 2 || status == 3 || status == 4 || status == 7) arrived += count;
            if (status == 3) inProgress = count;
            if (status == 7) waitingPayment = count;
            if (status == 6) noShow = count;
            if (status == 5) cancelled = count;
        }
        LocalDateTime startOfToday = today.atStartOfDay();
        LocalDateTime startOfTomorrow = today.plusDays(1).atStartOfDay();
        return AdminOperationsTodayResponse.builder()
                .totalAppointments(total - cancelled)
                .arrived(arrived)
                .inProgress(inProgress)
                .waitingPayment(waitingPayment)
                .noShow(noShow)
                .cancelled(cancelled)
                .roomsInUse(insightRepository.findRoomNamesInUse(today))
                .activeRooms(insightRepository.countActiveRooms())
                .avgWaitMinutes(firstAverage(insightRepository.averageWaitMinutes(startOfToday, startOfTomorrow)))
                .avgExamMinutes(firstAverage(insightRepository.averageExamMinutes(startOfToday, startOfTomorrow)))
                .longWaitCount(insightRepository.countLongWaitingCheckedIn(startOfToday, LocalDateTime.now().minusMinutes(longWaitMinutes)))
                .longWaitThresholdMinutes(longWaitMinutes)
                .build();
    }

    // Lấy giá trị trung bình ở cột đầu của dòng đầu tiên, làm tròn một chữ số; null khi chưa có ca nào
    private Double firstAverage(List<Object[]> rows) {
        if (rows.isEmpty() || rows.get(0) == null || rows.get(0)[0] == null) {
            return null;
        }
        return AdminOverviewCalculator.roundOneDecimal((Number) rows.get(0)[0]);
    }

    // Lấy số chỗ đã đặt trên tổng chỗ mở của các ngày sắp tới (bắt đầu từ ngày mai), ngày chưa mở lịch có capacity bằng 0.
    @Override
    @Transactional(readOnly = true)
    public AdminForwardCapacityResponse getForwardCapacity(int days) {
        if (days < 1 || days > MAX_FORWARD_DAYS) {
            throw new BadRequestException("Số ngày phải từ 1 đến " + MAX_FORWARD_DAYS);
        }
        LocalDate fromDate = LocalDate.now().plusDays(1);
        LocalDate toDate = fromDate.plusDays(days - 1L);
        Map<LocalDate, long[]> byDate = new HashMap<>();
        for (Object[] row : insightRepository.sumSlotsByDate(fromDate, toDate)) {
            byDate.put((LocalDate) row[0], new long[]{((Number) row[1]).longValue(), ((Number) row[2]).longValue()});
        }
        List<AdminForwardCapacityResponse.Day> result = new ArrayList<>();
        for (LocalDate date = fromDate; !date.isAfter(toDate); date = date.plusDays(1)) {
            long[] slots = byDate.getOrDefault(date, new long[]{0L, 0L});
            result.add(AdminForwardCapacityResponse.Day.builder()
                    .date(date)
                    .capacity(slots[0])
                    .booked(slots[1])
                    .fillRate(AdminOverviewCalculator.rate(slots[1], slots[0]))
                    .build());
        }
        return AdminForwardCapacityResponse.builder().days(result).build();
    }

    // Tổng hợp hoá đơn PENDING và đếm hoá đơn đã chờ quá số giờ cấu hình.
    @Override
    @Transactional(readOnly = true)
    public AdminPendingSummaryResponse getPendingSummary() {
        long count = 0;
        BigDecimal amount = BigDecimal.ZERO;
        List<Object[]> rows = invoiceRepository.summarizePendingInvoices();
        if (!rows.isEmpty() && rows.get(0) != null) {
            Object[] row = rows.get(0);
            count = row[0] == null ? 0 : ((Number) row[0]).longValue();
            amount = row[1] == null ? BigDecimal.ZERO : new BigDecimal(row[1].toString());
        }
        long overdue = insightRepository.countPendingInvoicesSince(
                LocalDateTime.now().minusHours(pendingInvoiceOverdueHours));
        return AdminPendingSummaryResponse.builder()
                .pendingCount(count)
                .pendingAmount(amount)
                .overdueCount(overdue)
                .overdueThresholdHours(pendingInvoiceOverdueHours)
                .build();
    }

    // Đếm lịch hẹn theo thứ và giờ trong số tuần gần nhất (không gồm hôm nay), trả kèm trung bình mỗi tuần.
    @Override
    @Transactional(readOnly = true)
    public AdminPeakHoursResponse getPeakHours(int weeks) {
        LocalDate endDate = LocalDate.now();
        LocalDate startDate = endDate.minusWeeks(weeks);
        List<AdminPeakHoursResponse.Cell> cells = new ArrayList<>();
        for (Object[] row : insightRepository.countBookingsByWeekdayAndHour(startDate, endDate)) {
            long total = ((Number) row[2]).longValue();
            cells.add(AdminPeakHoursResponse.Cell.builder()
                    .dayOfWeek(((Number) row[0]).intValue())
                    .hour(((Number) row[1]).intValue())
                    .total(total)
                    .average((double) total / weeks)
                    .build());
        }
        return AdminPeakHoursResponse.builder()
                .weeks(weeks).startDate(startDate).endDate(endDate).cells(cells).build();
    }

    // Lấy doanh thu dòng hoá đơn đã thu theo dịch vụ trong tháng hiện tại, nhiều tiền nhất trước.
    @Override
    @Transactional(readOnly = true)
    public AdminServiceRevenueResponse getServiceRevenue(int limit) {
        LocalDate startOfMonth = LocalDate.now().withDayOfMonth(1);
        List<AdminServiceRevenueResponse.ServiceRevenue> services = insightRepository
                .sumPaidRevenueByService(startOfMonth.atStartOfDay(),
                        startOfMonth.plusMonths(1).atStartOfDay(), PageRequest.of(0, limit))
                .stream()
                .map(row -> AdminServiceRevenueResponse.ServiceRevenue.builder()
                        .serviceName((String) row[0])
                        .revenue(row[1] == null ? BigDecimal.ZERO : new BigDecimal(row[1].toString()))
                        .bookingCount(row[2] == null ? 0 : ((Number) row[2]).longValue())
                        .build())
                .toList();
        return AdminServiceRevenueResponse.builder()
                .month(startOfMonth.getMonthValue()).year(startOfMonth.getYear()).services(services).build();
    }

    // Đếm kế hoạch ACTIVE theo loại, số kế hoạch có buổi trong 7 ngày tới và quá hạn,
    // rồi lấy buổi chờ gần nhất của mỗi kế hoạch để hiển thị tiến độ.
    @Override
    @Transactional(readOnly = true)
    public AdminTreatmentSummaryResponse getTreatmentSummary(int limit) {
        LocalDate today = LocalDate.now();
        long braces = 0;
        long implant = 0;
        long other = 0;
        for (Object[] row : insightRepository.countActiveTreatmentPlansByType()) {
            int type = row[0] == null ? 2 : ((Number) row[0]).intValue();
            long count = ((Number) row[1]).longValue();
            if (type == 0) braces += count;
            else if (type == 1) implant += count;
            else other += count;
        }

        // Lấy dư số buổi để sau khi bỏ trùng theo kế hoạch vẫn đủ số dòng cần hiển thị
        List<TreatmentSession> pendingSessions = insightRepository.findUpcomingPendingSessions(
                PageRequest.of(0, limit * 4));
        Set<String> seenPlans = new LinkedHashSet<>();
        List<AdminTreatmentSummaryResponse.UpcomingSession> sessions = new ArrayList<>();
        for (TreatmentSession session : pendingSessions) {
            TreatmentPlan plan = session.getTreatmentPlan();
            if (!seenPlans.add(plan.getTreatmentPlanId())) continue;
            sessions.add(AdminTreatmentSummaryResponse.UpcomingSession.builder()
                    .treatmentPlanId(plan.getTreatmentPlanId())
                    .patientCode(plan.getPatientProfile().getPatient().getPatientCode())
                    .planType(plan.getPlanType())
                    .planTitle(plan.getPlanTitle())
                    .completedSessions(plan.getCompletedSessions())
                    .totalSessions(plan.getTotalSessions())
                    .plannedDate(session.getPlannedDate())
                    .overdue(session.getPlannedDate().isBefore(today))
                    .totalAmount(plan.getTotalAmount())
                    .amountPaid(plan.getAmountPaid())
                    .build());
            if (sessions.size() >= limit) break;
        }

        // Công nợ theo kế hoạch: số kế hoạch còn tiền chưa thu và tổng số tiền còn lại
        long outstandingPlans = 0;
        BigDecimal outstandingAmount = BigDecimal.ZERO;
        List<Object[]> outstandingRows = insightRepository.summarizeOutstandingTreatmentPlans();
        if (!outstandingRows.isEmpty() && outstandingRows.get(0) != null) {
            Object[] row = outstandingRows.get(0);
            outstandingPlans = row[0] == null ? 0 : ((Number) row[0]).longValue();
            outstandingAmount = row[1] == null ? BigDecimal.ZERO : new BigDecimal(row[1].toString());
        }

        return AdminTreatmentSummaryResponse.builder()
                .outstandingPlans(outstandingPlans)
                .outstandingAmount(outstandingAmount)
                .activeBraces(braces)
                .activeImplant(implant)
                .activeOther(other)
                .dueNext7Days(insightRepository.countPlansWithSessionDueBetween(today, today.plusDays(7)))
                .overdue(insightRepository.countPlansWithOverdueSession(today))
                .sessions(sessions)
                .build();
    }

    // Năng suất từng bác sĩ trong kỳ [from, to], sắp xếp theo tên để không xếp hạng doanh thu hay số ca.
    @Override
    @Transactional(readOnly = true)
    public AdminDoctorProductivityResponse getDoctorProductivity(LocalDate from, LocalDate to) {
        if (from == null || to == null) {
            throw new BadRequestException("Thiếu tham số from hoặc to");
        }
        if (from.isAfter(to)) {
            throw new BadRequestException("Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc");
        }
        if (AdminOverviewCalculator.daysInclusive(from, to) > MAX_OVERVIEW_DAYS) {
            throw new BadRequestException("Khoảng thời gian tối đa " + MAX_OVERVIEW_DAYS + " ngày");
        }
        Map<String, Double> examByDoctor = new HashMap<>();
        for (Object[] row : insightRepository.averageExamMinutesByDoctor(from, to)) {
            examByDoctor.put((String) row[0], AdminOverviewCalculator.roundOneDecimal((Number) row[1]));
        }
        Map<String, Object[]> ratingByDoctor = new HashMap<>();
        for (Object[] row : insightRepository.averageRatingByDoctor(from.atStartOfDay(), to.plusDays(1).atStartOfDay())) {
            ratingByDoctor.put((String) row[0], row);
        }

        List<AdminDoctorProductivityResponse.Doctor> doctors = new ArrayList<>();
        for (Object[] row : insightRepository.summarizeOutcomesByDoctor(from, to)) {
            String staffId = (String) row[0];
            long completed = ((Number) row[3]).longValue();
            long lost = ((Number) row[4]).longValue() + ((Number) row[5]).longValue();
            Object[] rating = ratingByDoctor.get(staffId);
            doctors.add(AdminDoctorProductivityResponse.Doctor.builder()
                    .staffId(staffId)
                    .fullName((String) row[1])
                    .avatarUrl((String) row[2])
                    .completed(completed)
                    .lost(lost)
                    .lostRate(AdminOverviewCalculator.rate(lost, completed + lost))
                    .avgExamMinutes(examByDoctor.get(staffId))
                    .averageRating(rating == null ? null : AdminOverviewCalculator.roundOneDecimal((Number) rating[1]))
                    .ratingCount(rating == null ? 0 : ((Number) rating[2]).longValue())
                    .build());
        }
        doctors.sort(Comparator.comparing(AdminDoctorProductivityResponse.Doctor::getFullName,
                Comparator.nullsLast(String::compareToIgnoreCase)));
        return AdminDoctorProductivityResponse.builder().doctors(doctors).build();
    }

    // Chất lượng và thanh toán của kỳ [from, to]: hồ sơ chưa hoàn tất, đánh giá thấp, cơ cấu phương thức thanh toán.
    @Override
    @Transactional(readOnly = true)
    public AdminQualitySummaryResponse getQualitySummary(LocalDate from, LocalDate to) {
        if (from == null || to == null) {
            throw new BadRequestException("Thiếu tham số from hoặc to");
        }
        if (from.isAfter(to)) {
            throw new BadRequestException("Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc");
        }
        if (AdminOverviewCalculator.daysInclusive(from, to) > MAX_OVERVIEW_DAYS) {
            throw new BadRequestException("Khoảng thời gian tối đa " + MAX_OVERVIEW_DAYS + " ngày");
        }
        LocalDateTime start = from.atStartOfDay();
        LocalDateTime end = to.plusDays(1).atStartOfDay();

        long totalRatings = 0;
        Double averageRating = null;
        long lowRatings = 0;
        List<Object[]> ratingRows = insightRepository.summarizeRatings(start, end, LOW_RATING_MAX_SCORE);
        if (!ratingRows.isEmpty() && ratingRows.get(0) != null) {
            Object[] row = ratingRows.get(0);
            totalRatings = row[0] == null ? 0 : ((Number) row[0]).longValue();
            averageRating = AdminOverviewCalculator.roundOneDecimal((Number) row[1]);
            lowRatings = row[2] == null ? 0 : ((Number) row[2]).longValue();
        }

        List<AdminQualitySummaryResponse.PaymentMethodShare> methods = new ArrayList<>();
        for (Object[] row : insightRepository.sumPaidByPaymentMethod(start, end)) {
            // Hoá đơn cũ có thể chưa ghi phương thức, gộp vào OFFLINE (0)
            int method = row[0] == null ? 0 : ((Number) row[0]).intValue();
            methods.add(AdminQualitySummaryResponse.PaymentMethodShare.builder()
                    .method(method)
                    .invoiceCount(((Number) row[1]).longValue())
                    .amount(new BigDecimal(row[2].toString()))
                    .build());
        }

        return AdminQualitySummaryResponse.builder()
                .finishedBookings(insightRepository.countFinishedBookings(from, to))
                .incompleteRecords(insightRepository.countIncompleteRecords(from, to))
                .totalRatings(totalRatings)
                .averageRating(averageRating)
                .lowRatings(lowRatings)
                .lowRatingMaxScore(LOW_RATING_MAX_SCORE)
                .paymentMethods(methods)
                .build();
    }

    // Tổng quan kỳ [from, to] và kỳ trước cùng số ngày: doanh thu đã thu, lượt khám hoàn tất, tỉ lệ hoàn tất,
    // tỉ lệ vắng và hủy; kèm chuỗi theo ngày của kỳ này để vẽ biểu đồ đường.
    @Override
    @Transactional(readOnly = true)
    public AdminOverviewResponse getOverview(LocalDate from, LocalDate to) {
        if (from == null || to == null) {
            throw new BadRequestException("Thiếu tham số from hoặc to");
        }
        if (from.isAfter(to)) {
            throw new BadRequestException("Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc");
        }
        if (AdminOverviewCalculator.daysInclusive(from, to) > MAX_OVERVIEW_DAYS) {
            throw new BadRequestException("Khoảng thời gian tối đa " + MAX_OVERVIEW_DAYS + " ngày");
        }
        LocalDate[] previousRange = AdminOverviewCalculator.previousRange(from, to);
        PeriodData current = loadPeriod(from, to);
        PeriodData previous = loadPeriod(previousRange[0], previousRange[1]);

        List<AdminOverviewResponse.DailyPoint> trend = new ArrayList<>();
        for (LocalDate date = from; !date.isAfter(to); date = date.plusDays(1)) {
            trend.add(AdminOverviewResponse.DailyPoint.builder()
                    .date(date)
                    .revenue(current.revenueByDay.getOrDefault(date, BigDecimal.ZERO))
                    .completedVisits(current.doneByDay.getOrDefault(date, 0L))
                    .build());
        }

        AdminOverviewResponse.Period currentPeriod = toPeriod(current);
        AdminOverviewResponse.Period previousPeriod = toPeriod(previous);
        AdminOverviewResponse.Change change = AdminOverviewResponse.Change.builder()
                .revenue(AdminOverviewCalculator.percentChange(
                        currentPeriod.getRevenue().doubleValue(), previousPeriod.getRevenue().doubleValue()))
                .completedVisits(AdminOverviewCalculator.percentChange(
                        currentPeriod.getCompletedVisits(), previousPeriod.getCompletedVisits()))
                .completionRate(AdminOverviewCalculator.percentChange(
                        currentPeriod.getCompletionRate(), previousPeriod.getCompletionRate()))
                .lostRate(AdminOverviewCalculator.percentChange(
                        currentPeriod.getLostRate(), previousPeriod.getLostRate()))
                .newPatients(AdminOverviewCalculator.percentChange(
                        currentPeriod.getNewPatients(), previousPeriod.getNewPatients()))
                .build();
        return AdminOverviewResponse.builder()
                .from(from).to(to).previousFrom(previousRange[0]).previousTo(previousRange[1])
                .current(currentPeriod).previous(previousPeriod).change(change).trend(trend)
                .build();
    }

    // Đọc doanh thu theo ngày (theo paidAt) và số lịch có kết quả cuối theo ngày khám của một kỳ.
    private PeriodData loadPeriod(LocalDate from, LocalDate to) {
        PeriodData data = new PeriodData();
        for (Object[] row : insightRepository.sumPaidRevenueByDay(
                from.atStartOfDay(), to.plusDays(1).atStartOfDay())) {
            // toString của java.sql.Date và LocalDate đều ra yyyy-MM-dd
            LocalDate date = LocalDate.parse(row[0].toString());
            data.revenueByDay.put(date, new BigDecimal(row[1].toString()));
        }
        for (Object[] row : insightRepository.countFinalizedBookingsByDateAndStatus(from, to)) {
            LocalDate date = (LocalDate) row[0];
            int status = ((Number) row[1]).intValue();
            long count = ((Number) row[2]).longValue();
            if (status == 4) {
                data.doneByDay.merge(date, count, Long::sum);
                data.done += count;
            } else {
                data.lost += count;
            }
        }
        // Hồ sơ bệnh nhân mới tạo trong kỳ, cùng cách đếm với thẻ bệnh nhân mới theo tháng
        data.newPatients = patientProfileRepository.countActiveProfilesCreatedBetween(
                from.atStartOfDay(), to.plusDays(1).atStartOfDay());
        return data;
    }

    // Chuyển dữ liệu thô của một kỳ thành bốn chỉ số trả về.
    private AdminOverviewResponse.Period toPeriod(PeriodData data) {
        long finalized = data.done + data.lost;
        BigDecimal revenue = data.revenueByDay.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add);
        return AdminOverviewResponse.Period.builder()
                .revenue(revenue)
                .completedVisits(data.done)
                .finalizedBookings(finalized)
                .completionRate(AdminOverviewCalculator.rate(data.done, finalized))
                .lostRate(AdminOverviewCalculator.rate(data.lost, finalized))
                .newPatients(data.newPatients)
                .build();
    }

    // Dữ liệu thô của một kỳ: doanh thu theo ngày, số lịch hoàn tất theo ngày, tổng hoàn tất và tổng hủy hoặc không đến.
    private static final class PeriodData {
        private final Map<LocalDate, BigDecimal> revenueByDay = new HashMap<>();
        private final Map<LocalDate, Long> doneByDay = new HashMap<>();
        private long done;
        private long lost;
        private long newPatients;
    }

    // Gom các con số cần Admin xử lý: lịch chờ duyệt, không đến hôm nay, tái khám quá hạn, hoá đơn chờ lâu.
    @Override
    @Transactional(readOnly = true)
    public AdminActionItemsResponse getActionItems() {
        LocalDate today = LocalDate.now();
        long noShowToday = 0;
        for (Object[] row : insightRepository.countBookingsByStatusOnDate(today)) {
            if (((Number) row[0]).intValue() == 6) noShowToday = ((Number) row[1]).longValue();
        }
        return AdminActionItemsResponse.builder()
                .pendingScheduleApprovals(insightRepository.countPendingScheduleApprovals(today))
                .noShowToday(noShowToday)
                .overdueFollowUps(insightRepository.countPlansWithOverdueSession(today))
                .overduePendingInvoices(insightRepository.countPendingInvoicesSince(
                        LocalDateTime.now().minusHours(pendingInvoiceOverdueHours)))
                .build();
    }
}
