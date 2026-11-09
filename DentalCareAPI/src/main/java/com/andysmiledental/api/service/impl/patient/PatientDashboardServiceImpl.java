package com.andysmiledental.api.service.impl.patient;

import com.andysmiledental.api.dto.response.patient.*;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.TreatmentPlan;
import com.andysmiledental.api.repository.BookingRepository;
import com.andysmiledental.api.repository.TreatmentPlanRepository;
import com.andysmiledental.api.service.interfaces.patient.IPatientDashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;

@Service
@RequiredArgsConstructor
public class PatientDashboardServiceImpl implements IPatientDashboardService {

    private final BookingRepository bookingRepository;
    private final TreatmentPlanRepository treatmentPlanRepository;

    // Lấy lịch PENDING hoặc CONFIRMED gần nhất và tổng hợp ba stat mini cho dashboard.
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
