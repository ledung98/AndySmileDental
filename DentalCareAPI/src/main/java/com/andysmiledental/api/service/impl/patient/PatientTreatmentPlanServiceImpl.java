package com.andysmiledental.api.service.impl.patient;

import com.andysmiledental.api.dto.response.doctor.*;
import com.andysmiledental.api.entity.*;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.*;
import com.andysmiledental.api.service.interfaces.patient.IPatientTreatmentPlanService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class PatientTreatmentPlanServiceImpl implements IPatientTreatmentPlanService {

    private final PatientProfileRepository patientProfileRepository;
    private final TreatmentPlanRepository treatmentPlanRepository;
    private final TreatmentSessionRepository treatmentSessionRepository;
    private final PaymentScheduleRepository paymentScheduleRepository;

    // Lấy toàn bộ treatment plan thuộc tất cả profile của account
    @Override
    public List<TreatmentPlanResponse> getMyPlans(String accountId) {
        // Lấy danh sách profileId chưa bị xoá thuộc account này
        List<String> profileIds = patientProfileRepository
                .findByAccountAccountId(accountId)
                .stream()
                .filter(p -> !p.isDeleted())
                .map(PatientProfile::getPatientProfileId)
                .toList();

        if (profileIds.isEmpty()) {
            return List.of();
        }

        // Lấy tất cả plan theo profileIds, map sang response không kèm sessions/schedules
        return treatmentPlanRepository.findByPatientProfileIds(profileIds)
                .stream()
                .map(this::mapToResponse)
                .toList();
    }

    // Lấy chi tiết plan kèm sessions và payment schedules, kiểm tra plan có thuộc account không
    @Override
    public TreatmentPlanResponse getPlanDetail(String planId, String accountId) {
        TreatmentPlan plan = treatmentPlanRepository.findByIdWithDetails(planId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy treatment plan"));

        // Lấy profileId thuộc account để kiểm tra quyền sở hữu
        List<String> profileIds = patientProfileRepository
                .findByAccountAccountId(accountId)
                .stream()
                .filter(p -> !p.isDeleted())
                .map(PatientProfile::getPatientProfileId)
                .toList();

        if (!profileIds.contains(plan.getPatientProfile().getPatientProfileId())) {
            throw new AccessDeniedException("Bạn không có quyền xem treatment plan này");
        }

        // Map sang response rồi gắn sessions và payment schedules
        TreatmentPlanResponse response = mapToResponse(plan);

        List<TreatmentSessionResponse> sessions = treatmentSessionRepository
                .findByTreatmentPlanTreatmentPlanIdOrderBySessionOrderAsc(planId)
                .stream()
                .map(this::mapSessionToResponse)
                .toList();

        List<PaymentScheduleResponse> schedules = paymentScheduleRepository
                .findByTreatmentPlanTreatmentPlanIdOrderByDueDateAsc(planId)
                .stream()
                .map(this::mapScheduleToResponse)
                .toList();

        response.setSessions(sessions);
        response.setPaymentSchedules(schedules);

        return response;
    }

    // Map TreatmentPlan entity sang TreatmentPlanResponse (không kèm sessions/schedules)
    private TreatmentPlanResponse mapToResponse(TreatmentPlan plan) {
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
                .build();
    }

    // Map TreatmentSession entity sang TreatmentSessionResponse
    private TreatmentSessionResponse mapSessionToResponse(TreatmentSession session) {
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
    private PaymentScheduleResponse mapScheduleToResponse(PaymentSchedule ps) {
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

