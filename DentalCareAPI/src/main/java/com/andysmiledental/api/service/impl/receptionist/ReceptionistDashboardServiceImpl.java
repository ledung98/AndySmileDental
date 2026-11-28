package com.andysmiledental.api.service.impl.receptionist;

import com.andysmiledental.api.dto.response.receptionist.*;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.Invoice;
import com.andysmiledental.api.repository.BookingRepository;
import com.andysmiledental.api.repository.BookingStatusHistoryRepository;
import com.andysmiledental.api.repository.InvoiceRepository;
import com.andysmiledental.api.repository.ReceptionistDashboardInsightRepository;
import com.andysmiledental.api.service.interfaces.receptionist.IReceptionistDashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.*;
import java.time.temporal.TemporalAdjusters;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ReceptionistDashboardServiceImpl implements IReceptionistDashboardService {

    private final BookingRepository bookingRepository;
    private final ReceptionistDashboardInsightRepository insightRepository;
    private final BookingStatusHistoryRepository bookingStatusHistoryRepository;
    private final InvoiceRepository invoiceRepository;

    // Tổng hợp hàng đợi real-time và số walk-in từ lịch sử tạo thẳng CHECKED_IN của lễ tân.
    @Override
    @Transactional(readOnly = true)
    public ReceptionistCheckinQueueResponse getCheckinQueue() {
        LocalDate today = LocalDate.now();
        LocalDate weekStart = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        long walkInsToday = countWalkIns(today, today.plusDays(1));
        long walkInsThisWeek = countWalkIns(weekStart, today.plusDays(1));
        long elapsedDays = Duration.between(weekStart.atStartOfDay(), today.plusDays(1).atStartOfDay()).toDays();
        double average = BigDecimal.valueOf(walkInsThisWeek).divide(BigDecimal.valueOf(elapsedDays), 1,
                RoundingMode.HALF_UP).doubleValue();
        return ReceptionistCheckinQueueResponse.builder()
                .waitingCheckIn(bookingRepository.countByWorkDateAndStatus(today, 1))
                .inProgress(bookingRepository.countByWorkDateAndStatus(today, 3))
                .walkInsToday(walkInsToday).averageWalkInsPerDayThisWeek(average).build();
    }

    // Đọc trực tiếp số liệu PENDING vì đây là dữ liệu cần thay đổi ngay sau thao tác markPaid.
    @Override
    @Transactional(readOnly = true)
    public ReceptionistCashierSummaryResponse getCashierSummary() {
        List<Object[]> rows = invoiceRepository.summarizePendingInvoices();
        Object[] summary = rows.isEmpty() ? new Object[]{0L, BigDecimal.ZERO} : rows.get(0);
        return ReceptionistCashierSummaryResponse.builder()
                .pendingInvoices(((Number) summary[0]).longValue())
                .pendingAmount(summary[1] == null ? BigDecimal.ZERO : (BigDecimal) summary[1]).build();
    }

    // Nhóm lịch theo khung giờ và tạo danh sách tối đa năm booking quá giờ hoặc đang chờ thanh toán.
    @Override
    @Transactional(readOnly = true)
    public ReceptionistTodayTimelineResponse getTodayTimeline() {
        LocalTime now = LocalTime.now();
        List<Booking> bookings = bookingRepository.findReceptionistTimelineByDate(LocalDate.now());
        Map<LocalTime, List<Booking>> grouped = bookings.stream()
                .collect(Collectors.groupingBy(b -> b.getDoctorSchedule().getStartTime(), TreeMap::new, Collectors.toList()));
        List<ReceptionistTodayTimelineResponse.Slot> slots = grouped.entrySet().stream().map(entry ->
                ReceptionistTodayTimelineResponse.Slot.builder().startTime(entry.getKey())
                        .endTime(entry.getValue().get(0).getDoctorSchedule().getEndTime())
                        .bookingCount(entry.getValue().size())
                        .bookings(entry.getValue().stream().map(b -> toTimelineBooking(b, now)).toList()).build()).toList();

        List<ReceptionistTodayTimelineResponse.ActionItem> actions = new ArrayList<>();
        bookings.stream().filter(b -> b.getBookingStatus() == 1
                        && b.getDoctorSchedule().getStartTime().plusMinutes(15).isBefore(now))
                .sorted(Comparator.comparing(b -> b.getDoctorSchedule().getStartTime()))
                .map(this::toActionItem).forEach(actions::add);
        invoiceRepository.findReceptionistPendingInvoices(PageRequest.of(0, 5)).stream()
                .filter(invoice -> invoice.getUpdatedAt().isBefore(LocalDateTime.now().minusHours(1)))
                .map(this::toInvoiceActionItem).forEach(actions::add);
        bookings.stream().filter(b -> b.getBookingStatus() == 7)
                .sorted(Comparator.comparing(b -> b.getDoctorSchedule().getStartTime()))
                .map(this::toActionItem).forEach(actions::add);
        return ReceptionistTodayTimelineResponse.builder().slots(slots)
                .urgentActions(actions.stream().limit(5).toList()).build();
    }

    // Giữ đủ bảy ngày trong response, kể cả ngày không phát sinh booking.
    @Override
    @Transactional(readOnly = true)
    public ReceptionistWeeklyTrendResponse getWeeklyTrend() {
        LocalDate endDate = LocalDate.now();
        LocalDate startDate = endDate.minusDays(6);
        Map<LocalDate, long[]> values = initializeDateBuckets(startDate, endDate);
        for (Object[] row : bookingRepository.countReceptionistBookingsByDateAndStatus(startDate, endDate)) {
            int status = ((Number) row[1]).intValue();
            if (status == 4) values.get((LocalDate) row[0])[0] += ((Number) row[2]).longValue();
            if (status == 6) values.get((LocalDate) row[0])[1] += ((Number) row[2]).longValue();
        }
        return ReceptionistWeeklyTrendResponse.builder().data(values.entrySet().stream().map(entry ->
                ReceptionistWeeklyTrendResponse.Day.builder().date(entry.getKey()).done(entry.getValue()[0])
                        .noShow(entry.getValue()[1]).build()).toList()).build();
    }

    // Phân loại khung giờ trước 12h là sáng, trước 18h là chiều, còn lại là tối.
    @Override
    @Transactional(readOnly = true)
    public ReceptionistPeakHoursResponse getPeakHours() {
        LocalDate endDate = LocalDate.now();
        LocalDate startDate = endDate.minusDays(6);
        Map<LocalDate, long[]> values = initializeDateBuckets(startDate, endDate);
        for (Object[] row : bookingRepository.countReceptionistBookingsByDateAndStartTime(startDate, endDate)) {
            LocalTime time = (LocalTime) row[1];
            int bucket = time.isBefore(LocalTime.NOON) ? 0 : time.isBefore(LocalTime.of(18, 0)) ? 1 : 2;
            values.get((LocalDate) row[0])[bucket] += ((Number) row[2]).longValue();
        }
        return ReceptionistPeakHoursResponse.builder().data(values.entrySet().stream().map(entry ->
                ReceptionistPeakHoursResponse.Day.builder().date(entry.getKey()).morning(entry.getValue()[0])
                        .afternoon(entry.getValue()[1]).evening(entry.getValue()[2]).build()).toList()).build();
    }

    // Lấy invoice PENDING theo thời gian chờ lâu nhất và tóm tắt tối đa ba mục dịch vụ.
    @Override
    @Transactional(readOnly = true)
    public ReceptionistPendingInvoicesResponse getPendingInvoices(int limit) {
        List<ReceptionistPendingInvoicesResponse.PendingInvoice> invoices = invoiceRepository
                .findReceptionistPendingInvoices(PageRequest.of(0, limit)).stream().map(this::toPendingInvoice).toList();
        return ReceptionistPendingInvoicesResponse.builder().invoices(invoices).build();
    }

    // Đếm walk-in trong khoảng ngày nửa mở để không phụ thuộc phần thời gian của timestamp.
    private long countWalkIns(LocalDate startDate, LocalDate endDate) {
        return bookingStatusHistoryRepository.countWalkInsByCreatedAtRange(startDate.atStartOfDay(), endDate.atStartOfDay());
    }

    // Chuyển booking sang item timeline và đánh dấu quá giờ 15 phút chưa check-in.
    private ReceptionistTodayTimelineResponse.BookingItem toTimelineBooking(Booking booking, LocalTime now) {
        boolean overdue = booking.getBookingStatus() == 1
                && booking.getDoctorSchedule().getStartTime().plusMinutes(15).isBefore(now);
        return ReceptionistTodayTimelineResponse.BookingItem.builder().bookingId(booking.getBookingId())
                .bookingCode(booking.getBookingCode())
                .patientName(booking.getPatientProfile().getPatient().getFullName())
                .doctorName(booking.getDoctorSchedule().getDoctor().getFullName())
                .serviceName(booking.getDoctorSchedule().getService().getServiceName())
                .bookingStatus(booking.getBookingStatus()).overdue(overdue).build();
    }

    // Chuyển booking cần xử lý thành mô tả ngắn cho action list.
    private ReceptionistTodayTimelineResponse.ActionItem toActionItem(Booking booking) {
        boolean overdue = booking.getBookingStatus() == 1;
        return ReceptionistTodayTimelineResponse.ActionItem.builder().type(overdue ? "OVERDUE_CHECKIN" : "WAITING_PAYMENT")
                .targetId(booking.getBookingId())
                .description(overdue ? booking.getPatientProfile().getPatient().getFullName() + " quá giờ check-in"
                        : booking.getPatientProfile().getPatient().getFullName() + " đang chờ thanh toán")
                .appointmentTime(booking.getDoctorSchedule().getStartTime()).build();
    }

    // Chuyển invoice chờ quá một giờ thành action thu tiền ưu tiên trên dashboard.
    private ReceptionistTodayTimelineResponse.ActionItem toInvoiceActionItem(Invoice invoice) {
        return ReceptionistTodayTimelineResponse.ActionItem.builder().type("OVERDUE_INVOICE")
                .targetId(invoice.getInvoiceId())
                .description(invoice.getBooking().getPatientProfile().getPatient().getFullName()
                        + " có hóa đơn chờ thu quá một giờ")
                .appointmentTime(invoice.getBooking().getDoctorSchedule().getStartTime()).build();
    }

    // Khởi tạo bucket theo ngày bằng LinkedHashMap để giữ thứ tự tăng dần ổn định cho biểu đồ.
    private Map<LocalDate, long[]> initializeDateBuckets(LocalDate startDate, LocalDate endDate) {
        Map<LocalDate, long[]> values = new LinkedHashMap<>();
        for (LocalDate date = startDate; !date.isAfter(endDate); date = date.plusDays(1)) values.put(date, new long[3]);
        return values;
    }

    // Chuyển invoice sang dòng chờ thu và ghép nội dung dịch vụ đã được chốt trong invoice item.
    private ReceptionistPendingInvoicesResponse.PendingInvoice toPendingInvoice(Invoice invoice) {
        String services = invoice.getItems().stream().map(item -> item.getDescription()).limit(3)
                .collect(Collectors.joining(", "));
        return ReceptionistPendingInvoicesResponse.PendingInvoice.builder().invoiceId(invoice.getInvoiceId())
                .bookingId(invoice.getBooking().getBookingId()).bookingCode(invoice.getBooking().getBookingCode())
                .patientName(invoice.getBooking().getPatientProfile().getPatient().getFullName())
                .doctorName(invoice.getBooking().getDoctorSchedule().getDoctor().getFullName())
                .serviceSummary(services).finalAmount(invoice.getFinalAmount())
                .pendingSince(invoice.getUpdatedAt())
                .collectionFlow(invoice.getCollectionFlow())
                .bookingStatus(invoice.getBooking().getBookingStatus())
                .clinicalCompletedAt(invoice.getBooking().getClinicalCompletedAt()).build();
    }

    // Ghép công suất và số lịch đã đặt theo giờ của hôm nay, chỉ trả các giờ có lịch làm việc hoặc có lịch hẹn.
    @Override
    @Transactional(readOnly = true)
    public ReceptionistHourlyCapacityResponse getHourlyCapacity() {
        LocalDate today = LocalDate.now();
        Map<Integer, long[]> byHour = new TreeMap<>();
        for (Object[] row : insightRepository.sumCapacityByHour(today)) {
            byHour.computeIfAbsent(((Number) row[0]).intValue(), ignored -> new long[2])[1] = ((Number) row[1]).longValue();
        }
        for (Object[] row : insightRepository.countBookedByHour(today)) {
            byHour.computeIfAbsent(((Number) row[0]).intValue(), ignored -> new long[2])[0] = ((Number) row[1]).longValue();
        }
        List<ReceptionistHourlyCapacityResponse.HourCapacity> hours =
                new ArrayList<>();
        byHour.forEach((hour, values) -> hours.add(
                ReceptionistHourlyCapacityResponse.HourCapacity.builder()
                        .hour(hour).booked(values[0]).capacity(values[1]).build()));
        return ReceptionistHourlyCapacityResponse.builder()
                .workDate(today).hours(hours).build();
    }
}
