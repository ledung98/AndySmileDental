package com.andysmiledental.api.service.impl.admin;

import com.andysmiledental.api.dto.response.admin.AdminActionItemsResponse;
import com.andysmiledental.api.dto.response.admin.AdminOperationsTodayResponse;
import com.andysmiledental.api.dto.response.admin.AdminPeakHoursResponse;
import com.andysmiledental.api.dto.response.admin.AdminPendingSummaryResponse;
import com.andysmiledental.api.dto.response.admin.AdminServiceRevenueResponse;
import com.andysmiledental.api.dto.response.admin.AdminTreatmentSummaryResponse;
import com.andysmiledental.api.entity.TreatmentPlan;
import com.andysmiledental.api.entity.TreatmentSession;
import com.andysmiledental.api.repository.AdminDashboardInsightRepository;
import com.andysmiledental.api.repository.InvoiceRepository;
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
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class AdminDashboardInsightServiceImpl implements IAdminDashboardInsightService {

    private final AdminDashboardInsightRepository insightRepository;
    private final InvoiceRepository invoiceRepository;

    // Số giờ một hoá đơn PENDING được coi là chờ quá lâu, cấu hình trong application.properties
    @Value("${dashboard.pending-invoice-overdue-hours:2}")
    private int pendingInvoiceOverdueHours;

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
        return AdminOperationsTodayResponse.builder()
                .totalAppointments(total - cancelled)
                .arrived(arrived)
                .inProgress(inProgress)
                .waitingPayment(waitingPayment)
                .noShow(noShow)
                .cancelled(cancelled)
                .roomsInUse(insightRepository.findRoomNamesInUse(today))
                .activeRooms(insightRepository.countActiveRooms())
                .build();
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
                    .build());
            if (sessions.size() >= limit) break;
        }

        return AdminTreatmentSummaryResponse.builder()
                .activeBraces(braces)
                .activeImplant(implant)
                .activeOther(other)
                .dueNext7Days(insightRepository.countPlansWithSessionDueBetween(today, today.plusDays(7)))
                .overdue(insightRepository.countPlansWithOverdueSession(today))
                .sessions(sessions)
                .build();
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
