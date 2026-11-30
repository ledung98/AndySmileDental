package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.BookingStatusHistory;
import com.andysmiledental.api.entity.DoctorSchedule;
import com.andysmiledental.api.entity.Notification;
import com.andysmiledental.api.entity.Patient;
import com.andysmiledental.api.entity.PatientProfile;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.entity.TreatmentPlan;
import com.andysmiledental.api.entity.TreatmentSession;
import com.andysmiledental.api.repository.AccountRepository;
import com.andysmiledental.api.repository.BookingRepository;
import com.andysmiledental.api.repository.BookingStatusHistoryRepository;
import com.andysmiledental.api.repository.DoctorScheduleRepository;
import com.andysmiledental.api.repository.NotificationRepository;
import com.andysmiledental.api.repository.PaymentScheduleRepository;
import com.andysmiledental.api.repository.TreatmentPlanRepository;
import com.andysmiledental.api.repository.TreatmentSessionRepository;
import com.andysmiledental.api.sse.BookingSsePublisher;
import com.andysmiledental.api.sse.NotificationSsePublisher;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TreatmentPlanCancellationTest {

    @Mock TreatmentPlanRepository treatmentPlanRepository;
    @Mock TreatmentSessionRepository treatmentSessionRepository;
    @Mock PaymentScheduleRepository paymentScheduleRepository;
    @Mock BookingRepository bookingRepository;
    @Mock AccountRepository accountRepository;
    @Mock DoctorScheduleRepository doctorScheduleRepository;
    @Mock BookingStatusHistoryRepository historyRepository;
    @Mock NotificationRepository notificationRepository;
    @Mock BookingSsePublisher bookingSsePublisher;
    @Mock NotificationSsePublisher notificationSsePublisher;
    @InjectMocks TreatmentPlanServiceImpl service;

    @Test
    void cancellingPlanCancelsSessionAndPeriodicBookingsOnce() {
        Staff doctor = Staff.builder().staffId("doctor-1").fullName("Bác sĩ A").build();
        Account doctorAccount = Account.builder().accountId("doctor-account").staff(doctor).build();
        Account patientAccount = Account.builder().accountId("patient-account").cancelCount(4).build();
        PatientProfile profile = PatientProfile.builder().patientProfileId("profile-1")
                .account(patientAccount).patient(Patient.builder().fullName("Bệnh nhân A").build()).build();
        TreatmentPlan plan = TreatmentPlan.builder().treatmentPlanId("plan-1").doctor(doctor)
                .patientProfile(profile).planTitle("Điều trị A").status(0)
                .totalSessions(2).completedSessions(2)
                .totalAmount(new BigDecimal("1000")).amountPaid(new BigDecimal("500")).build();
        DoctorSchedule slot = DoctorSchedule.builder().doctorScheduleId("slot-1")
                .doctor(doctor).currentSlots(1).status(1).build();
        Booking sessionBooking = Booking.builder().bookingId("session-booking")
                .bookingCode("AND-SESSION").bookingStatus(1).doctorSchedule(slot)
                .sourceTreatmentPlan(plan).build();
        Booking periodicBooking = Booking.builder().bookingId("periodic-booking")
                .bookingCode("AND-PERIODIC").bookingStatus(0)
                .sourceTreatmentPlan(plan).build();
        TreatmentSession session = TreatmentSession.builder().treatmentSessionId("session-1")
                .treatmentPlan(plan).scheduledBooking(sessionBooking).build();

        when(accountRepository.findById("doctor-account")).thenReturn(Optional.of(doctorAccount));
        when(treatmentPlanRepository.findByIdWithDetails("plan-1")).thenReturn(Optional.of(plan));
        when(treatmentSessionRepository.findByTreatmentPlanTreatmentPlanIdOrderBySessionOrderAsc("plan-1"))
                .thenReturn(List.of(session));
        when(bookingRepository.findPendingBySourceTreatmentPlanId("plan-1"))
                .thenReturn(List.of(sessionBooking, periodicBooking));
        when(bookingRepository.findByIdWithLock("session-booking")).thenReturn(Optional.of(sessionBooking));
        when(bookingRepository.findByIdWithLock("periodic-booking")).thenReturn(Optional.of(periodicBooking));
        when(doctorScheduleRepository.findByIdWithLock("slot-1")).thenReturn(Optional.of(slot));
        when(paymentScheduleRepository.findByTreatmentPlanTreatmentPlanIdOrderByDueDateAsc("plan-1"))
                .thenReturn(List.of());

        service.cancelTreatmentPlan("plan-1", "doctor-account");

        assertThat(plan.getStatus()).isEqualTo(2);
        assertThat(sessionBooking.getBookingStatus()).isEqualTo(5);
        assertThat(periodicBooking.getBookingStatus()).isEqualTo(5);
        assertThat(slot.getCurrentSlots()).isZero();
        assertThat(patientAccount.getCancelCount()).isEqualTo(4);
        verify(accountRepository, never()).save(any(Account.class));
        verify(bookingRepository, times(1)).findByIdWithLock("session-booking");
        verify(bookingRepository, times(1)).findByIdWithLock("periodic-booking");
        verify(doctorScheduleRepository).save(slot);
        verify(bookingSsePublisher).publishArrivalsChanged("session-booking", 5, "doctor-1");

        ArgumentCaptor<BookingStatusHistory> histories = ArgumentCaptor.forClass(BookingStatusHistory.class);
        verify(historyRepository, times(2)).save(histories.capture());
        assertThat(histories.getAllValues()).extracting(BookingStatusHistory::getOldStatus)
                .containsExactlyInAnyOrder(1, 0);
        assertThat(histories.getAllValues()).allMatch(history -> history.getNewStatus() == 5);

        ArgumentCaptor<Notification> notification = ArgumentCaptor.forClass(Notification.class);
        verify(notificationRepository).save(notification.capture());
        assertThat(notification.getValue().getContent())
                .contains("AND-SESSION", "AND-PERIODIC");
    }
}
