package com.andysmiledental.api.service.impl.doctor;

import com.andysmiledental.api.dto.response.doctor.*;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.TreatmentSession;
import com.andysmiledental.api.repository.BookingRepository;
import com.andysmiledental.api.repository.DoctorDashboardInsightRepository;
import com.andysmiledental.api.repository.InvoiceRepository;
import com.andysmiledental.api.repository.TreatmentPlanRepository;
import com.andysmiledental.api.repository.TreatmentSessionRepository;
import com.andysmiledental.api.service.interfaces.doctor.IDoctorDashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class DoctorDashboardServiceImpl implements IDoctorDashboardService {

    private final BookingRepository bookingRepository;
    private final InvoiceRepository invoiceRepository;
    private final TreatmentPlanRepository treatmentPlanRepository;
    private final TreatmentSessionRepository treatmentSessionRepository;
    private final DoctorDashboardInsightRepository insightRepository;

    // Lấy các chỉ số hôm nay, số buổi DONE và doanh thu PAID theo bác sĩ hiện tại.
    @Override
    @Transactional(readOnly = true)
    public DoctorTodayStatsResponse getTodayStats(String staffId) {
        LocalDate today = LocalDate.now();
        LocalDate firstDayThisMonth = today.withDayOfMonth(1);
        LocalDate firstDayNextMonth = firstDayThisMonth.plusMonths(1);
        LocalDate firstDayLastMonth = firstDayThisMonth.minusMonths(1);
        long total = bookingRepository.countActiveDoctorBookingsByDate(staffId, today);
        long completed = bookingRepository.countDoctorBookingByDateAndStatus(staffId, today, 4);

        return DoctorTodayStatsResponse.builder()
                .totalBookingsToday(total).completedBookingsToday(completed).waitingBookingsToday(total - completed)
                .completedSessionsThisMonth(bookingRepository.countDoneDoctorBookingsByWorkDateRange(
                        staffId, firstDayThisMonth, firstDayNextMonth))
                .completedSessionsLastMonth(bookingRepository.countDoneDoctorBookingsByWorkDateRange(
                        staffId, firstDayLastMonth, firstDayThisMonth))
                .contributedRevenueThisMonth(revenueOrZero(staffId, firstDayThisMonth, firstDayNextMonth))
                .contributedRevenueLastMonth(revenueOrZero(staffId, firstDayLastMonth, firstDayThisMonth))
                .build();
    }

    // Lấy bảng bệnh nhân hôm nay, chỉ gồm lịch đã gắn slot của chính bác sĩ và đã sắp theo giờ tăng dần.
    @Override
    @Transactional(readOnly = true)
    public DoctorTodayPatientsResponse getTodayPatients(String staffId) {
        List<DoctorTodayPatientsResponse.Patient> patients = bookingRepository
                .findDoctorTaskList(staffId, LocalDate.now(), null, null, PageRequest.of(0, 1000))
                // Giữ lịch không đến (6) để dòng thời gian hiện đúng ô bị bỏ trống, chỉ bỏ lịch đã huỷ (5)
                .stream().filter(booking -> booking.getBookingStatus() != 5)
                .map(this::toTodayPatient).toList();
        return DoctorTodayPatientsResponse.builder().patients(patients).build();
    }

    // Lấy số plan ACTIVE cùng số session đã có scheduled booking trong bảy ngày kế tiếp.
    @Override
    @Transactional(readOnly = true)
    public DoctorTreatmentSummaryResponse getTreatmentSummary(String staffId) {
        LocalDate today = LocalDate.now();
        return DoctorTreatmentSummaryResponse.builder()
                .activeTreatmentPlans(treatmentPlanRepository.countByDoctor_StaffIdAndStatus(staffId, 0))
                .followUpsDueWithinSevenDays(treatmentSessionRepository.countUpcomingSessionsByDoctor(
                        staffId, today, today.plusDays(7)))
                .build();
    }

    // Dựng từng bucket bảy ngày liên tiếp, tuần cuối cùng kết thúc ở hôm nay để biểu đồ luôn có dữ liệu gần nhất.
    @Override
    @Transactional(readOnly = true)
    public DoctorWeeklyStatsResponse getWeeklyStats(String staffId, int weeks) {
        LocalDate today = LocalDate.now();
        LocalDate startDate = today.minusDays((long) weeks * 7 - 1);
        Map<LocalDate, long[]> counts = new LinkedHashMap<>();
        for (int index = 0; index < weeks; index++) {
            counts.put(startDate.plusDays((long) index * 7), new long[2]);
        }
        for (Object[] row : bookingRepository.countDoctorBookingsByWorkDateAndStatus(staffId, startDate, today)) {
            int status = ((Number) row[1]).intValue();
            if (status != 4 && status != 5 && status != 6) continue;
            LocalDate bucket = startDate.plusDays((long) Math.floorDiv(
                    ((LocalDate) row[0]).toEpochDay() - startDate.toEpochDay(), 7) * 7);
            long[] value = counts.get(bucket);
            if (status == 4) value[0] += ((Number) row[2]).longValue();
            else value[1] += ((Number) row[2]).longValue();
        }
        List<DoctorWeeklyStatsResponse.Week> data = counts.entrySet().stream().map(entry ->
                DoctorWeeklyStatsResponse.Week.builder().startDate(entry.getKey())
                        .endDate(entry.getKey().plusDays(6)).done(entry.getValue()[0])
                        .cancelledOrNoShow(entry.getValue()[1]).build()).toList();
        return DoctorWeeklyStatsResponse.builder().weeks(weeks).data(data).build();
    }

    // Lấy năm nhóm loại booking của tháng hiện tại, giữ cả nhóm chưa phát sinh để FE vẽ biểu đồ nhất quán.
    @Override
    @Transactional(readOnly = true)
    public DoctorServiceDistributionResponse getServiceDistribution(String staffId) {
        LocalDate startDate = LocalDate.now().withDayOfMonth(1);
        Map<String, Long> counts = new LinkedHashMap<>();
        for (String type : List.of("CONSULTATION", "SINGLE", "BRACES", "IMPLANT", "FOLLOW_UP")) counts.put(type, 0L);
        for (Object[] row : bookingRepository.countDoctorBookingTypesByWorkDateRange(staffId, startDate, startDate.plusMonths(1))) {
            String type = ((Number) row[0]).intValue() == 2 ? "FOLLOW_UP" : serviceTypeLabel(((Number) row[1]).intValue());
            counts.computeIfPresent(type, (ignored, value) -> value + ((Number) row[2]).longValue());
        }
        return DoctorServiceDistributionResponse.builder().distributions(counts.entrySet().stream()
                .map(entry -> DoctorServiceDistributionResponse.Item.builder().type(entry.getKey()).count(entry.getValue()).build())
                .toList()).build();
    }

    // Lấy session tái khám đã được tạo booking, không suy diễn ngày từ interval để tránh trả về lịch chưa tồn tại.
    @Override
    @Transactional(readOnly = true)
    public DoctorUpcomingSessionsResponse getUpcomingSessions(String staffId, int days, int limit) {
        LocalDate today = LocalDate.now();
        List<DoctorUpcomingSessionsResponse.Session> sessions = treatmentSessionRepository
                .findUpcomingSessionsByDoctor(staffId, today, today.plusDays(days), PageRequest.of(0, limit)).stream()
                .map(this::toUpcomingSession).toList();
        return DoctorUpcomingSessionsResponse.builder().sessions(sessions).build();
    }

    // Chuyển booking sang dữ liệu bảng hôm nay mà không làm lộ thông tin của bệnh nhân khác.
    private DoctorTodayPatientsResponse.Patient toTodayPatient(Booking booking) {
        return DoctorTodayPatientsResponse.Patient.builder().bookingId(booking.getBookingId())
                .patientId(booking.getPatientProfile().getPatient().getPatientId())
                .patientCode(booking.getPatientProfile().getPatient().getPatientCode())
                .patientName(booking.getPatientProfile().getPatient().getFullName())
                .startTime(booking.getDoctorSchedule().getStartTime())
                .serviceName(booking.getDoctorSchedule().getService().getServiceName())
                .roomName(booking.getDoctorSchedule().getRoom() == null ? null : booking.getDoctorSchedule().getRoom().getRoomName())
                .bookingType(booking.getBookingType()).bookingStatus(booking.getBookingStatus())
                .endTime(booking.getDoctorSchedule().getEndTime())
                .dateOfBirth(booking.getPatientProfile().getPatient().getDateOfBirth())
                .allergyNote(booking.getPatientProfile().getPatient().getAllergyNote())
                .medicalHistory(booking.getPatientProfile().getPatient().getMedicalHistory())
                .checkedInAt(booking.getCheckedInAt())
                .inProgressAt(booking.getInProgressAt())
                .completedAt(booking.getCompletedAt())
                .build();
    }

    // Chuyển session kèm booking tái khám đã eager load sang dữ liệu tối giản cho dashboard.
    private DoctorUpcomingSessionsResponse.Session toUpcomingSession(TreatmentSession session) {
        return DoctorUpcomingSessionsResponse.Session.builder().treatmentPlanId(session.getTreatmentPlan().getTreatmentPlanId())
                .patientName(session.getTreatmentPlan().getPatientProfile().getPatient().getFullName())
                .planType(session.getTreatmentPlan().getPlanType()).sessionOrder(session.getSessionOrder())
                .totalSessions(session.getTreatmentPlan().getTotalSessions())
                .scheduledDate(session.getScheduledBooking().getDoctorSchedule().getWorkDate())
                .startTime(session.getScheduledBooking().getDoctorSchedule().getStartTime()).build();
    }

    // Đọc doanh thu PAID từ repository và chuẩn hóa null thành zero cho response ổn định.
    private BigDecimal revenueOrZero(String staffId, LocalDate startDate, LocalDate endDate) {
        BigDecimal value = invoiceRepository.sumPaidRevenueByDoctorAndPaidAtRange(
                staffId, startDate.atStartOfDay(), endDate.atStartOfDay());
        return value == null ? BigDecimal.ZERO : value;
    }

    // Ánh xạ ordinal ServiceType sang nhãn năm nhóm đã thống nhất cho dashboard.
    private String serviceTypeLabel(int serviceType) {
        return switch (serviceType) {
            case 0 -> "SINGLE";
            case 1 -> "BRACES";
            case 2 -> "IMPLANT";
            case 3 -> "CONSULTATION";
            default -> "UNKNOWN";
        };
    }

    // Gom dữ liệu bổ sung cho dashboard v2: khung giờ hôm nay, việc còn dở trong 7 ngày gần nhất
    // và các chỉ số cá nhân của tháng (thời gian khám trung bình, đánh giá, tỉ lệ không đến).
    @Override
    @Transactional(readOnly = true)
    public DoctorInsightsResponse getInsights(String staffId) {
        LocalDate today = LocalDate.now();
        LocalDate firstDayThisMonth = today.withDayOfMonth(1);
        LocalDateTime since = LocalDateTime.now().minusDays(7);

        List<DoctorInsightsResponse.Slot> slots = insightRepository.findDoctorSlotsOnDate(staffId, today).stream()
                .map(schedule -> DoctorInsightsResponse.Slot.builder()
                        .startTime(schedule.getStartTime()).endTime(schedule.getEndTime())
                        .maxSlots(schedule.getMaxSlots() == null ? 0 : schedule.getMaxSlots())
                        .currentSlots(schedule.getCurrentSlots() == null ? 0 : schedule.getCurrentSlots())
                        .build())
                .toList();

        // Việc còn dở: phiếu khám chưa kết luận, phiếu chỉ định nháp, ca đã thu trước thủ thuật nhưng chưa hoàn thành
        List<DoctorInsightsResponse.PendingWork> pending = new ArrayList<>();
        insightRepository.findRecordsWithoutConclusion(staffId, since).forEach(record -> pending.add(
                DoctorInsightsResponse.PendingWork.builder().type("DRAFT_RECORD")
                        .bookingId(record.getBooking().getBookingId()).bookingCode(record.getBooking().getBookingCode())
                        .patientName(record.getBooking().getPatientProfile().getPatient().getFullName())
                        .occurredAt(record.getUpdatedAt() != null ? record.getUpdatedAt() : record.getCreatedAt()).build()));
        insightRepository.findDraftServiceOrders(staffId, since).forEach(order -> pending.add(
                DoctorInsightsResponse.PendingWork.builder().type("DRAFT_SERVICE_ORDER")
                        .bookingId(order.getBooking().getBookingId()).bookingCode(order.getBooking().getBookingCode())
                        .patientName(order.getBooking().getPatientProfile().getPatient().getFullName())
                        .occurredAt(order.getUpdatedAt()).build()));
        insightRepository.findPaidButNotCompleted(staffId).forEach(booking -> pending.add(
                DoctorInsightsResponse.PendingWork.builder().type("PAID_NOT_COMPLETED")
                        .bookingId(booking.getBookingId()).bookingCode(booking.getBookingCode())
                        .patientName(booking.getPatientProfile().getPatient().getFullName())
                        .occurredAt(booking.getInProgressAt()).build()));
        pending.sort(Comparator.comparing(DoctorInsightsResponse.PendingWork::getOccurredAt,
                Comparator.nullsLast(Comparator.reverseOrder())));

        // Thời gian khám trung bình: từ lúc tiếp nhận đến lúc hoàn tất chuyên môn, bỏ các mốc thiếu hoặc lệch
        long totalMinutes = 0;
        int examCount = 0;
        for (Object[] row : insightRepository.findExamTimestamps(staffId, firstDayThisMonth, today.plusDays(1))) {
            LocalDateTime start = (LocalDateTime) row[0];
            LocalDateTime end = (LocalDateTime) row[1];
            if (start == null || end == null || end.isBefore(start)) continue;
            totalMinutes += Duration.between(start, end).toMinutes();
            examCount++;
        }

        Double averageRating = null;
        long ratingCount = 0;
        List<Object[]> ratingRows = insightRepository.summarizeRatings(staffId,
                firstDayThisMonth.atStartOfDay(), firstDayThisMonth.plusMonths(1).atStartOfDay());
        if (!ratingRows.isEmpty() && ratingRows.get(0) != null) {
            Object[] row = ratingRows.get(0);
            averageRating = row[0] == null ? null : ((Number) row[0]).doubleValue();
            ratingCount = row[1] == null ? 0 : ((Number) row[1]).longValue();
        }

        // Tỉ lệ không đến: số lịch NO_SHOW (6) trên các lịch đã chốt, bỏ PENDING (0) và CANCELLED (5)
        long eligible = 0;
        long noShow = 0;
        for (Object[] row : insightRepository.countStatusesByWorkDateRange(staffId, firstDayThisMonth, today.plusDays(1))) {
            int status = ((Number) row[0]).intValue();
            long count = ((Number) row[1]).longValue();
            if (status == 0 || status == 5) continue;
            eligible += count;
            if (status == 6) noShow += count;
        }

        return DoctorInsightsResponse.builder()
                .slots(slots)
                .pendingWork(pending)
                .averageExamMinutes(examCount == 0 ? null : (double) totalMinutes / examCount)
                .averageRating(averageRating)
                .ratingCount(ratingCount)
                .noShowRate(eligible == 0 ? 0D : noShow * 100D / eligible)
                .build();
    }
}
