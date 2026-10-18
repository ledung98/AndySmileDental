package com.andysmiledental.api.service.impl.receptionist;

import com.andysmiledental.api.dto.response.doctor.PaymentScheduleResponse;
import com.andysmiledental.api.dto.response.doctor.TreatmentPlanResponse;
import com.andysmiledental.api.dto.response.doctor.TreatmentSessionResponse;
import com.andysmiledental.api.entity.PaymentSchedule;
import com.andysmiledental.api.entity.TreatmentPlan;
import com.andysmiledental.api.entity.TreatmentSession;
import com.andysmiledental.api.repository.PaymentScheduleRepository;
import com.andysmiledental.api.repository.TreatmentPlanRepository;
import com.andysmiledental.api.repository.TreatmentSessionRepository;
import com.andysmiledental.api.service.interfaces.receptionist.IReceptionistTreatmentPlanService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ReceptionistTreatmentPlanServiceImpl implements IReceptionistTreatmentPlanService {

    private final TreatmentPlanRepository treatmentPlanRepository;
    private final TreatmentSessionRepository treatmentSessionRepository;
    private final PaymentScheduleRepository paymentScheduleRepository;

    // Lấy danh sách plan ACTIVE có hoạt động trong tháng: parse yearMonth,
    // tính startOfMonth và endOfMonth, truy vấn repository, map sang response kèm sessions và schedules
    @Override
    public Page<TreatmentPlanResponse> getActivePlansThisMonth(String yearMonth, Pageable pageable) {
        YearMonth ym;
        try {
            ym = (yearMonth != null && !yearMonth.isBlank())
                    ? YearMonth.parse(yearMonth)
                    : YearMonth.now();
        } catch (DateTimeParseException e) {
            ym = YearMonth.now();
        }

        LocalDate startOfMonth = ym.atDay(1);
        LocalDate endOfMonth = ym.atEndOfMonth();

        Page<TreatmentPlan> planPage = treatmentPlanRepository
                .findActivePlansThisMonth(startOfMonth, endOfMonth, pageable);

        return planPage.map(plan -> {
            List<TreatmentSession> sessions = treatmentSessionRepository
                    .findByTreatmentPlanTreatmentPlanIdOrderBySessionOrderAsc(plan.getTreatmentPlanId());
            List<PaymentSchedule> schedules = paymentScheduleRepository
                    .findByTreatmentPlanTreatmentPlanIdOrderByDueDateAsc(plan.getTreatmentPlanId());
            return buildPlanResponse(plan, sessions, schedules);
        });
    }

    // Map TreatmentPlan entity sang TreatmentPlanResponse kèm sessions và schedules
    private TreatmentPlanResponse buildPlanResponse(TreatmentPlan plan,
                                                    List<TreatmentSession> sessions,
                                                    List<PaymentSchedule> schedules) {
        boolean isClinicallyComplete = plan.getTotalSessions() != null
                && plan.getCompletedSessions() != null
                && plan.getCompletedSessions() >= plan.getTotalSessions();

        return TreatmentPlanResponse.builder()
                .treatmentPlanId(plan.getTreatmentPlanId())
                .patientProfileId(plan.getPatientProfile().getPatientProfileId())
                .patientName(plan.getPatientProfile().getPatient().getFullName())
                .doctorStaffId(plan.getDoctor().getStaffId())
                .doctorName(plan.getDoctor().getFullName())
                .planType(plan.getPlanType())
                .planTitle(plan.getPlanTitle())
                .description(plan.getDescription())
                .startDate(plan.getStartDate())
                .endDate(plan.getEndDate())
                .status(plan.getStatus())
                .totalAmount(plan.getTotalAmount())
                .initialDeposit(plan.getInitialDeposit())
                .monthlyPayment(plan.getMonthlyPayment())
                .amountPaid(plan.getAmountPaid())
                .durationMonths(plan.getDurationMonths())
                .nextBookingDate(plan.getNextBookingDate())
                .totalSessions(plan.getTotalSessions())
                .completedSessions(plan.getCompletedSessions())
                .notes(plan.getNotes())
                .isClinicallyComplete(isClinicallyComplete)
                .createdAt(plan.getCreatedAt())
                .updatedAt(plan.getUpdatedAt())
                .sessions(sessions.stream().map(this::buildSessionResponse).collect(Collectors.toList()))
                .paymentSchedules(schedules.stream().map(this::buildScheduleResponse).collect(Collectors.toList()))
                .build();
    }

    // Map TreatmentSession entity sang TreatmentSessionResponse
    private TreatmentSessionResponse buildSessionResponse(TreatmentSession session) {
        return TreatmentSessionResponse.builder()
                .treatmentSessionId(session.getTreatmentSessionId())
                .treatmentPlanId(session.getTreatmentPlan().getTreatmentPlanId())
                .bookingId(session.getBooking() != null ? session.getBooking().getBookingId() : null)
                .sessionLabel(session.getSessionLabel())
                .sessionFee(session.getSessionFee())
                .sessionOrder(session.getSessionOrder())
                .plannedDate(session.getPlannedDate())
                .status(session.getStatus())
                .notes(session.getNotes())
                .plannedDescription(session.getPlannedDescription())
                .actualNotes(session.getActualNotes())
                .nextSessionIntervalDays(session.getNextSessionIntervalDays())
                .scheduledBookingId(session.getScheduledBooking() != null
                        ? session.getScheduledBooking().getBookingId() : null)
                .followUpNotes(session.getFollowUpNotes())
                .createdAt(session.getCreatedAt())
                .updatedAt(session.getUpdatedAt())
                .build();
    }

    // Map PaymentSchedule entity sang PaymentScheduleResponse
    private PaymentScheduleResponse buildScheduleResponse(PaymentSchedule ps) {
        return PaymentScheduleResponse.builder()
                .paymentScheduleId(ps.getPaymentScheduleId())
                .treatmentPlanId(ps.getTreatmentPlan().getTreatmentPlanId())
                .dueDate(ps.getDueDate())
                .amount(ps.getAmount())
                .sessionLabel(ps.getSessionLabel())
                .status(ps.getStatus())
                .paidAt(ps.getPaidAt())
                .createdAt(ps.getCreatedAt())
                .updatedAt(ps.getUpdatedAt())
                .build();
    }
}
