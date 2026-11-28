package com.andysmiledental.api.service.impl.patient;

import com.andysmiledental.api.dto.response.patient.*;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.TreatmentPlan;
import com.andysmiledental.api.entity.MedicalRecord;
import com.andysmiledental.api.entity.PatientProfile;
import com.andysmiledental.api.repository.BookingRepository;
import com.andysmiledental.api.repository.PatientDashboardInsightRepository;
import com.andysmiledental.api.repository.TreatmentPlanRepository;
import com.andysmiledental.api.service.interfaces.patient.IPatientDashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class PatientDashboardServiceImpl implements IPatientDashboardService {

    private final BookingRepository bookingRepository;
    private final TreatmentPlanRepository treatmentPlanRepository;
    private final PatientDashboardInsightRepository insightRepository;

    // Số ngày gần nhất được nhắc đánh giá lần khám
    private static final int RATING_REMINDER_DAYS = 30;

    // Gom dữ liệu bổ sung của dashboard v2: lịch đang ở phòng khám, hoá đơn chờ thanh toán,
    // lần khám chưa đánh giá, lời dặn của bác sĩ gần nhất và lịch sắp tới của từng hồ sơ.
    @Override
    @Transactional(readOnly = true)
    public PatientDashboardInsightsResponse getInsights(String accountId) {
        LocalDate today = LocalDate.now();

        List<PatientDashboardInsightsResponse.CurrentVisit> currentVisits = insightRepository
                .findCurrentVisits(accountId, today).stream()
                .map(booking -> PatientDashboardInsightsResponse.CurrentVisit.builder()
                        .bookingId(booking.getBookingId()).bookingCode(booking.getBookingCode())
                        .patientName(booking.getPatientProfile().getPatient().getFullName())
                        .serviceName(booking.getDoctorSchedule().getService().getServiceName())
                        .doctorName(booking.getDoctorSchedule().getDoctor().getFullName())
                        .roomName(booking.getDoctorSchedule().getRoom() == null ? null
                                : booking.getDoctorSchedule().getRoom().getRoomName())
                        .startTime(booking.getDoctorSchedule().getStartTime())
                        .bookingStatus(booking.getBookingStatus())
                        .checkedInAt(booking.getCheckedInAt()).build())
                .toList();

        // Hoá đơn chờ thanh toán: số tiền lấy từ hoá đơn PENDING, booking chưa có hoá đơn thì để null
        List<Booking> waiting = insightRepository.findWaitingPaymentBookings(accountId);
        Map<String, BigDecimal> amounts = new HashMap<>();
        if (!waiting.isEmpty()) {
            insightRepository.sumPendingInvoiceAmounts(waiting.stream().map(Booking::getBookingId).toList())
                    .forEach(row -> amounts.put((String) row[0], (BigDecimal) row[1]));
        }
        List<PatientDashboardInsightsResponse.PendingPayment> pendingPayments = waiting.stream()
                .map(booking -> PatientDashboardInsightsResponse.PendingPayment.builder()
                        .bookingId(booking.getBookingId()).bookingCode(booking.getBookingCode())
                        .patientName(booking.getPatientProfile().getPatient().getFullName())
                        .serviceName(booking.getDoctorSchedule().getService().getServiceName())
                        .workDate(booking.getDoctorSchedule().getWorkDate())
                        .amount(amounts.get(booking.getBookingId())).build())
                .toList();

        List<PatientDashboardInsightsResponse.UnratedVisit> unratedVisits = insightRepository
                .findUnratedDoneBookings(accountId, today.minusDays(RATING_REMINDER_DAYS)).stream()
                .map(booking -> PatientDashboardInsightsResponse.UnratedVisit.builder()
                        .bookingId(booking.getBookingId()).bookingCode(booking.getBookingCode())
                        .patientName(booking.getPatientProfile().getPatient().getFullName())
                        .serviceName(booking.getDoctorSchedule().getService().getServiceName())
                        .doctorName(booking.getDoctorSchedule().getDoctor().getFullName())
                        .workDate(booking.getDoctorSchedule().getWorkDate()).build())
                .toList();

        PatientDashboardInsightsResponse.LatestAdvice latestAdvice = insightRepository
                .findLatestAdviceRecords(accountId, PageRequest.of(0, 1)).stream().findFirst()
                .map(this::toLatestAdvice).orElse(null);

        return PatientDashboardInsightsResponse.builder()
                .currentVisits(currentVisits)
                .pendingPayments(pendingPayments)
                .unratedVisits(unratedVisits)
                .latestAdvice(latestAdvice)
                .profiles(buildProfileSchedules(accountId, today))
                .build();
    }

    // Lời dặn lấy kết luận chuyên môn, thiếu thì dùng chẩn đoán cuối; kèm cờ đã đặt lịch tái khám hay chưa.
    private PatientDashboardInsightsResponse.LatestAdvice toLatestAdvice(MedicalRecord record) {
        Booking booking = record.getBooking();
        String conclusion = record.getProfessionalConclusion() != null && !record.getProfessionalConclusion().isBlank()
                ? record.getProfessionalConclusion() : record.getFinalDiagnosis();
        LocalDate reExamDate = record.getReExaminationDate();
        // Có lịch sắp tới tính từ ngày khám đó trở đi thì xem như đã đặt lịch tái khám
        boolean booked = reExamDate != null && insightRepository.existsUpcomingBooking(
                booking.getPatientProfile().getPatientProfileId(), booking.getDoctorSchedule().getWorkDate().plusDays(1));
        return PatientDashboardInsightsResponse.LatestAdvice.builder()
                .bookingId(booking.getBookingId())
                .patientName(booking.getPatientProfile().getPatient().getFullName())
                .doctorName(booking.getDoctorSchedule().getDoctor().getFullName())
                .serviceName(booking.getDoctorSchedule().getService().getServiceName())
                .workDate(booking.getDoctorSchedule().getWorkDate())
                .conclusion(conclusion)
                .followUpNote(record.getFollowUpNote())
                .reExaminationDate(reExamDate)
                .reExaminationBooked(booked)
                .build();
    }

    // Mỗi hồ sơ kèm lịch sắp tới sớm nhất và ngày khám xong gần nhất.
    private List<PatientDashboardInsightsResponse.ProfileSchedule> buildProfileSchedules(String accountId, LocalDate today) {
        Map<String, Booking> nextByProfile = new LinkedHashMap<>();
        for (Booking booking : insightRepository.findUpcomingBookings(accountId, today)) {
            nextByProfile.putIfAbsent(booking.getPatientProfile().getPatientProfileId(), booking);
        }
        Map<String, LocalDate> lastVisit = new HashMap<>();
        insightRepository.findLastVisitDates(accountId)
                .forEach(row -> lastVisit.put((String) row[0], (LocalDate) row[1]));

        return insightRepository.findActiveProfiles(accountId).stream().map((PatientProfile profile) -> {
            Booking next = nextByProfile.get(profile.getPatientProfileId());
            return PatientDashboardInsightsResponse.ProfileSchedule.builder()
                    .patientProfileId(profile.getPatientProfileId())
                    .fullName(profile.getPatient().getFullName())
                    .relationshipType(profile.getRelationshipType())
                    .self(profile.isSelf())
                    .nextBookingId(next == null ? null : next.getBookingId())
                    .nextWorkDate(next == null ? null : next.getDoctorSchedule().getWorkDate())
                    .nextStartTime(next == null ? null : next.getDoctorSchedule().getStartTime())
                    .nextServiceName(next == null ? null : next.getDoctorSchedule().getService().getServiceName())
                    .nextBookingStatus(next == null ? null : next.getBookingStatus())
                    .lastVisitDate(lastVisit.get(profile.getPatientProfileId()))
                    .build();
        }).toList();
    }

    // Lấy lịch PENDING hoặc BOOKED gần nhất và tổng hợp ba stat mini cho dashboard.
    @Override
    @Transactional(readOnly = true)
    public PatientNextBookingResponse getNextBooking(String accountId) {
        LocalDate today = LocalDate.now();
        Booking booking = bookingRepository.findNextPatientDashboardBooking(
                accountId, today, PageRequest.of(0, 1)).stream().findFirst().orElse(null);
        return PatientNextBookingResponse.builder()
                .nextBooking(booking == null ? null : toNextBooking(booking))
                .completedVisits(bookingRepository.countPatientBookingsByStatus(accountId, 4))
                .activeTreatmentPlans(treatmentPlanRepository.countActivePatientDashboardPlans(accountId))
                .daysUntilNextBooking(booking == null ? null
                        : ChronoUnit.DAYS.between(today, booking.getDoctorSchedule().getWorkDate()))
                .build();
    }

    // Lấy plan ACTIVE đã fetch quan hệ đơn cần thiết và chuẩn hóa các giá trị tiến độ null thành zero.
    @Override
    @Transactional(readOnly = true)
    public PatientActivePlansResponse getActivePlans(String accountId) {
        List<PatientActivePlansResponse.ActivePlan> plans = treatmentPlanRepository
                .findActivePatientDashboardPlans(accountId).stream().map(this::toActivePlan).toList();
        return PatientActivePlansResponse.builder().plans(plans).build();
    }

    // Lấy đúng số lịch DONE được yêu cầu bằng Pageable tại database layer.
    @Override
    @Transactional(readOnly = true)
    public PatientRecentHistoryResponse getRecentHistory(String accountId, int limit) {
        List<PatientRecentHistoryResponse.HistoryItem> bookings = bookingRepository
                .findRecentPatientDashboardHistory(accountId, PageRequest.of(0, limit)).stream()
                .map(this::toHistoryItem).toList();
        return PatientRecentHistoryResponse.builder().bookings(bookings).build();
    }

    // Chuyển booking gần nhất sang dữ liệu banner, không trả thông tin nội bộ ngoài nhu cầu hiển thị.
    private PatientNextBookingResponse.NextBooking toNextBooking(Booking booking) {
        return PatientNextBookingResponse.NextBooking.builder().bookingId(booking.getBookingId())
                .bookingCode(booking.getBookingCode())
                .patientName(booking.getPatientProfile().getPatient().getFullName())
                .doctorName(booking.getDoctorSchedule().getDoctor().getFullName())
                .doctorAvatarUrl(booking.getDoctorSchedule().getDoctor().getAvatarUrl())
                .serviceName(booking.getDoctorSchedule().getService().getServiceName())
                .workDate(booking.getDoctorSchedule().getWorkDate())
                .startTime(booking.getDoctorSchedule().getStartTime())
                .endTime(booking.getDoctorSchedule().getEndTime())
                .roomName(booking.getDoctorSchedule().getRoom() == null ? null
                        : booking.getDoctorSchedule().getRoom().getRoomName())
                .bookingStatus(booking.getBookingStatus())
                .cancellable(booking.getBookingStatus() == 0 || booking.getBookingStatus() == 1).build();
    }

    // Chuyển TreatmentPlan sang dữ liệu hai thanh tiến độ buổi khám và thanh toán.
    private PatientActivePlansResponse.ActivePlan toActivePlan(TreatmentPlan plan) {
        return PatientActivePlansResponse.ActivePlan.builder().treatmentPlanId(plan.getTreatmentPlanId())
                .patientName(plan.getPatientProfile().getPatient().getFullName()).planTitle(plan.getPlanTitle())
                .planType(plan.getPlanType()).doctorName(plan.getDoctor().getFullName())
                .completedSessions(plan.getCompletedSessions() == null ? 0 : plan.getCompletedSessions())
                .totalSessions(plan.getTotalSessions() == null ? 0 : plan.getTotalSessions())
                .amountPaid(plan.getAmountPaid() == null ? BigDecimal.ZERO : plan.getAmountPaid())
                .totalAmount(plan.getTotalAmount() == null ? BigDecimal.ZERO : plan.getTotalAmount())
                .nextBookingDate(plan.getNextBookingDate()).build();
    }

    // Chuyển booking DONE sang item timeline lịch sử gần đây.
    private PatientRecentHistoryResponse.HistoryItem toHistoryItem(Booking booking) {
        return PatientRecentHistoryResponse.HistoryItem.builder().bookingId(booking.getBookingId())
                .bookingCode(booking.getBookingCode())
                .patientName(booking.getPatientProfile().getPatient().getFullName())
                .workDate(booking.getDoctorSchedule().getWorkDate())
                .startTime(booking.getDoctorSchedule().getStartTime())
                .doctorName(booking.getDoctorSchedule().getDoctor().getFullName())
                .serviceName(booking.getDoctorSchedule().getService().getServiceName())
                .bookingStatus(booking.getBookingStatus()).build();
    }
}
