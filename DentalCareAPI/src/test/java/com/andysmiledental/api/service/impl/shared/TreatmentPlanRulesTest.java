package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.dto.request.doctor.CreateTreatmentPlanRequest;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.DoctorSchedule;
import com.andysmiledental.api.entity.Patient;
import com.andysmiledental.api.entity.PatientProfile;
import com.andysmiledental.api.entity.PaymentSchedule;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.repository.AccountRepository;
import com.andysmiledental.api.repository.BookingRepository;
import com.andysmiledental.api.repository.MedicalRecordRepository;
import com.andysmiledental.api.repository.PaymentScheduleRepository;
import com.andysmiledental.api.repository.TreatmentPlanRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Kiểm tra quy tắc kế hoạch điều trị niềng răng (US-23).
 * AC1: tiền cọc dưới 5% tổng chi phí thì bị từ chối.
 * AC2: kế hoạch niềng 12 tháng sinh đúng 12 kỳ thanh toán, mỗi kỳ cách nhau một tháng.
 */
@ExtendWith(MockitoExtension.class)
class TreatmentPlanRulesTest {

    @Mock TreatmentPlanRepository treatmentPlanRepository;
    @Mock PaymentScheduleRepository paymentScheduleRepository;
    @Mock BookingRepository bookingRepository;
    @Mock MedicalRecordRepository medicalRecordRepository;
    @Mock AccountRepository accountRepository;
    @InjectMocks TreatmentPlanServiceImpl service;

    private static final LocalDate START = LocalDate.of(2027, 1, 15);

    /** Chuẩn bị bác sĩ, booking đang khám có phiếu khám, để tới bước kiểm tiền cọc. */
    private void stubValidBookingAndDoctor() {
        Staff doctor = Staff.builder().staffId("doctor-1").fullName("BS A").build();
        Account doctorAccount = Account.builder().accountId("doc-acc").staff(doctor).build();
        DoctorSchedule schedule = DoctorSchedule.builder().doctorScheduleId("ds-1").doctor(doctor).build();
        Patient patient = Patient.builder().patientId("p-1").fullName("Bệnh nhân A").build();
        PatientProfile profile = PatientProfile.builder().patientProfileId("pp-1").patient(patient).build();
        Booking booking = Booking.builder().bookingId("bk-1").bookingStatus(3)
                .doctorSchedule(schedule).patientProfile(profile).build();

        when(accountRepository.findById("doc-acc")).thenReturn(Optional.of(doctorAccount));
        when(bookingRepository.findById("bk-1")).thenReturn(Optional.of(booking));
        when(medicalRecordRepository.existsByBookingBookingId("bk-1")).thenReturn(true);
    }

    private static CreateTreatmentPlanRequest bracesRequest(String total, String deposit,
                                                            int months, String monthly) {
        CreateTreatmentPlanRequest request = new CreateTreatmentPlanRequest();
        request.setBookingId("bk-1");
        request.setPlanType(0); // BRACES
        request.setPlanTitle("Niềng răng");
        request.setStartDate(START);
        request.setTotalAmount(new BigDecimal(total));
        request.setInitialDeposit(new BigDecimal(deposit));
        request.setDurationMonths(months);
        request.setMonthlyPayment(new BigDecimal(monthly));
        return request;
    }

    @Test
    void depositBelowFivePercentIsRejected() {
        stubValidBookingAndDoctor();
        // 5% của 40.000.000 là 2.000.000; đặt cọc 1.000.000 phải bị từ chối
        CreateTreatmentPlanRequest request = bracesRequest("40000000", "1000000", 12, "2000000");

        assertThatThrownBy(() -> service.createTreatmentPlan(request, "doc-acc"))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("5%");
        verify(treatmentPlanRepository, never()).save(any());
        verify(paymentScheduleRepository, never()).saveAll(any());
    }

    @Test
    void twelveMonthBracesCreatesTwelveMonthlyPaymentSchedules() {
        stubValidBookingAndDoctor();
        CreateTreatmentPlanRequest request = bracesRequest("40000000", "2000000", 12, "3000000");

        service.createTreatmentPlan(request, "doc-acc");

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<PaymentSchedule>> captor = ArgumentCaptor.forClass(List.class);
        verify(paymentScheduleRepository).saveAll(captor.capture());
        List<PaymentSchedule> schedules = captor.getValue();

        assertThat(schedules).hasSize(12);
        assertThat(schedules.get(0).getDueDate()).isEqualTo(START.plusMonths(1));
        assertThat(schedules.get(11).getDueDate()).isEqualTo(START.plusMonths(12));
        for (int i = 1; i < schedules.size(); i++) {
            assertThat(schedules.get(i).getDueDate())
                    .isEqualTo(schedules.get(i - 1).getDueDate().plusMonths(1));
        }
    }
}
