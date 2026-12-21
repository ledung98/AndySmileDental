// FILE LƯU TẠM (file 3). Đích: DentalCareAPI/src/test/java/com/andysmiledental/api/service/impl/shared/TreatmentPlanServiceCoverageTest.java
// Phạm vi: getTreatmentPlansByProfile, getMyTreatmentPlans, getTreatmentPlanById (quyền), addSession, updateSessionStatus.
// Dùng mock() cho entity để không phụ thuộc tên setter. Chưa biên dịch, chưa chạy.
package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.dto.request.doctor.AddTreatmentSessionRequest;
import com.andysmiledental.api.dto.request.doctor.UpdateTreatmentSessionRequest;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Patient;
import com.andysmiledental.api.entity.PatientProfile;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.entity.TreatmentPlan;
import com.andysmiledental.api.entity.TreatmentSession;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.*;
import com.andysmiledental.api.sse.BookingSsePublisher;
import com.andysmiledental.api.service.interfaces.shared.INotificationService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class TreatmentPlanServiceCoverageTest {

    @Mock TreatmentPlanRepository treatmentPlanRepository;
    @Mock TreatmentSessionRepository treatmentSessionRepository;
    @Mock PaymentScheduleRepository paymentScheduleRepository;
    @Mock AccountRepository accountRepository;
    @Mock BookingRepository bookingRepository;
    @Mock MedicalRecordRepository medicalRecordRepository;
    @Mock PatientProfileRepository patientProfileRepository;
    @Mock INotificationService notificationService;
    @Mock BookingSsePublisher bookingSsePublisher;

    @InjectMocks
    TreatmentPlanServiceImpl service;

    private static final String DOCTOR_ACC = "acc-doc";
    private static final String PLAN_ID = "plan-001";

    private Account doctorAccount(String staffId) {
        Staff staff = mock(Staff.class);
        when(staff.getStaffId()).thenReturn(staffId);
        Account acc = mock(Account.class);
        when(acc.getStaff()).thenReturn(staff);
        return acc;
    }

    private TreatmentPlan planOwnedBy(String staffId, int planType, int status) {
        Staff doctor = mock(Staff.class);
        when(doctor.getStaffId()).thenReturn(staffId);
        TreatmentPlan plan = mock(TreatmentPlan.class);
        when(plan.getDoctor()).thenReturn(doctor);
        when(plan.getTreatmentPlanId()).thenReturn(PLAN_ID);
        when(plan.getPlanType()).thenReturn(planType);
        when(plan.getStatus()).thenReturn(status);
        PatientProfile profile = mock(PatientProfile.class);
        when(profile.getPatientProfileId()).thenReturn("profile-001");
        when(profile.getPatient()).thenReturn(mock(Patient.class));
        when(plan.getPatientProfile()).thenReturn(profile);
        return plan;
    }

    /* ── Danh sách theo hồ sơ và theo bác sĩ ── */

    @Test
    void getTreatmentPlansByProfile_accountNotFound_notFound() {
        when(accountRepository.findById(DOCTOR_ACC)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getTreatmentPlansByProfile("profile-001", DOCTOR_ACC))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void getTreatmentPlansByProfile_accountWithoutStaff_denied() {
        Account patient = mock(Account.class);
        when(patient.getStaff()).thenReturn(null);
        when(accountRepository.findById(DOCTOR_ACC)).thenReturn(Optional.of(patient));

        assertThatThrownBy(() -> service.getTreatmentPlansByProfile("profile-001", DOCTOR_ACC))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void getTreatmentPlansByProfile_doctor_mapsEachPlan() {
        when(accountRepository.findById(DOCTOR_ACC)).thenAnswer(inv -> Optional.of(doctorAccount("staff-001")));
        TreatmentPlan plan = planOwnedBy("staff-001", 1, 0);
        when(treatmentPlanRepository.findByPatientProfileId("profile-001")).thenReturn(List.of(plan));

        assertThat(service.getTreatmentPlansByProfile("profile-001", DOCTOR_ACC)).hasSize(1);
    }

    @Test
    void getMyTreatmentPlans_doctorWithoutStaff_denied() {
        Account acc = mock(Account.class);
        when(acc.getStaff()).thenReturn(null);
        when(accountRepository.findById(DOCTOR_ACC)).thenReturn(Optional.of(acc));

        assertThatThrownBy(() -> service.getMyTreatmentPlans(DOCTOR_ACC))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void getMyTreatmentPlans_doctor_returnsOwnPlans() {
        when(accountRepository.findById(DOCTOR_ACC)).thenAnswer(inv -> Optional.of(doctorAccount("staff-001")));
        TreatmentPlan plan = planOwnedBy("staff-001", 1, 0);
        when(treatmentPlanRepository.findByDoctorStaffId("staff-001")).thenReturn(List.of(plan));

        assertThat(service.getMyTreatmentPlans(DOCTOR_ACC)).hasSize(1);
    }

    /* ── Chi tiết plan: kiểm tra quyền sở hữu ── */

    @Test
    void getTreatmentPlanById_planOfOtherDoctor_denied() {
        when(accountRepository.findById(DOCTOR_ACC)).thenAnswer(inv -> Optional.of(doctorAccount("staff-001")));
        when(treatmentPlanRepository.findByIdWithDetails(PLAN_ID))
                .thenAnswer(inv -> Optional.of(planOwnedBy("staff-999", 1, 0)));

        assertThatThrownBy(() -> service.getTreatmentPlanById(PLAN_ID, DOCTOR_ACC))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void getTreatmentPlanById_planMissing_notFound() {
        when(accountRepository.findById(DOCTOR_ACC)).thenAnswer(inv -> Optional.of(doctorAccount("staff-001")));
        when(treatmentPlanRepository.findByIdWithDetails(PLAN_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getTreatmentPlanById(PLAN_ID, DOCTOR_ACC))
                .isInstanceOf(NotFoundException.class);
    }

    /* ── addSession: bảng quyết định loại plan và trạng thái ── */

    @Test
    void addSession_planNotImplant_rejected() {
        when(accountRepository.findById(DOCTOR_ACC)).thenAnswer(inv -> Optional.of(doctorAccount("staff-001")));
        when(treatmentPlanRepository.findByIdWithDetails(PLAN_ID))
                .thenAnswer(inv -> Optional.of(planOwnedBy("staff-001", 2, 0)));
        AddTreatmentSessionRequest req = new AddTreatmentSessionRequest();

        assertThatThrownBy(() -> service.addSession(PLAN_ID, req, DOCTOR_ACC))
                .isInstanceOf(BadRequestException.class);
        verify(treatmentSessionRepository, never()).save(any());
    }

    @Test
    void addSession_cancelledPlan_rejected() {
        when(accountRepository.findById(DOCTOR_ACC)).thenAnswer(inv -> Optional.of(doctorAccount("staff-001")));
        when(treatmentPlanRepository.findByIdWithDetails(PLAN_ID))
                .thenAnswer(inv -> Optional.of(planOwnedBy("staff-001", 1, 2)));
        AddTreatmentSessionRequest req = new AddTreatmentSessionRequest();

        assertThatThrownBy(() -> service.addSession(PLAN_ID, req, DOCTOR_ACC))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void addSession_implantActive_savesWithNextOrder() {
        when(accountRepository.findById(DOCTOR_ACC)).thenAnswer(inv -> Optional.of(doctorAccount("staff-001")));
        when(treatmentPlanRepository.findByIdWithDetails(PLAN_ID))
                .thenAnswer(inv -> Optional.of(planOwnedBy("staff-001", 1, 0)));
        when(treatmentSessionRepository.countByTreatmentPlanId(PLAN_ID)).thenReturn(3);
        AddTreatmentSessionRequest req = new AddTreatmentSessionRequest();
        req.setSessionLabel("Buổi 4");
        req.setSessionFee(BigDecimal.valueOf(500_000));
        req.setNotes("ghi chú");

        service.addSession(PLAN_ID, req, DOCTOR_ACC);

        verify(treatmentSessionRepository).save(argThat(s ->
                s.getSessionOrder() == 4 && s.getStatus() == 0 && "Buổi 4".equals(s.getSessionLabel())));
    }

    /* ── updateSessionStatus: plan đã hủy, session không tồn tại, session khác plan ── */

    @Test
    void updateSessionStatus_cancelledPlan_rejected() {
        when(accountRepository.findById(DOCTOR_ACC)).thenAnswer(inv -> Optional.of(doctorAccount("staff-001")));
        when(treatmentPlanRepository.findByIdWithDetails(PLAN_ID))
                .thenAnswer(inv -> Optional.of(planOwnedBy("staff-001", 1, 2)));
        UpdateTreatmentSessionRequest req = new UpdateTreatmentSessionRequest();

        assertThatThrownBy(() -> service.updateSessionStatus(PLAN_ID, "sess-1", req, DOCTOR_ACC))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void updateSessionStatus_sessionMissing_notFound() {
        when(accountRepository.findById(DOCTOR_ACC)).thenAnswer(inv -> Optional.of(doctorAccount("staff-001")));
        when(treatmentPlanRepository.findByIdWithDetails(PLAN_ID))
                .thenAnswer(inv -> Optional.of(planOwnedBy("staff-001", 1, 0)));
        when(treatmentSessionRepository.findById("sess-404")).thenReturn(Optional.empty());
        UpdateTreatmentSessionRequest req = new UpdateTreatmentSessionRequest();

        assertThatThrownBy(() -> service.updateSessionStatus(PLAN_ID, "sess-404", req, DOCTOR_ACC))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void updateSessionStatus_sessionOfOtherPlan_denied() {
        when(accountRepository.findById(DOCTOR_ACC)).thenAnswer(inv -> Optional.of(doctorAccount("staff-001")));
        when(treatmentPlanRepository.findByIdWithDetails(PLAN_ID))
                .thenAnswer(inv -> Optional.of(planOwnedBy("staff-001", 1, 0)));
        TreatmentPlan otherPlan = mock(TreatmentPlan.class);
        when(otherPlan.getTreatmentPlanId()).thenReturn("plan-999");
        TreatmentSession foreign = TreatmentSession.builder()
                .treatmentSessionId("sess-1")
                .treatmentPlan(otherPlan)
                .build();
        when(treatmentSessionRepository.findById("sess-1")).thenReturn(Optional.of(foreign));
        UpdateTreatmentSessionRequest req = new UpdateTreatmentSessionRequest();

        assertThatThrownBy(() -> service.updateSessionStatus(PLAN_ID, "sess-1", req, DOCTOR_ACC))
                .isInstanceOf(AccessDeniedException.class);
    }
}
