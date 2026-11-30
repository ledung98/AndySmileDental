package com.andysmiledental.api.service.impl.patient;

import com.andysmiledental.api.dto.request.booking.CancelBookingRequest;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.BookingStatusHistory;
import com.andysmiledental.api.entity.DoctorSchedule;
import com.andysmiledental.api.entity.PatientProfile;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.repository.AccountRepository;
import com.andysmiledental.api.repository.BookingRepository;
import com.andysmiledental.api.repository.BookingStatusHistoryRepository;
import com.andysmiledental.api.repository.DoctorScheduleRepository;
import com.andysmiledental.api.service.interfaces.shared.INotificationService;
import com.andysmiledental.api.sse.BookingSsePublisher;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PatientBookingCancellationTest {

    @Mock BookingRepository bookingRepository;
    @Mock AccountRepository accountRepository;
    @Mock DoctorScheduleRepository doctorScheduleRepository;
    @Mock BookingStatusHistoryRepository historyRepository;
    @Mock INotificationService notificationService;
    @Mock BookingSsePublisher bookingSsePublisher;
    @InjectMocks PatientBookingServiceImpl service;

    @Test
    void bookedTreatmentWithSlotIncreasesCancelCount() {
        Account account = Account.builder().accountId("account-1").cancelCount(2).build();
        DoctorSchedule slot = DoctorSchedule.builder()
                .doctorScheduleId("slot-1").doctor(Staff.builder().staffId("doctor-1").build())
                .currentSlots(1).status(1).build();
        Booking booking = booking(account, 1, slot);
        stubBookingAndAccount(booking, account);

        service.cancelBooking("booking-1", "account-1", request());

        assertThat(account.getCancelCount()).isEqualTo(3);
        assertThat(slot.getCurrentSlots()).isZero();
        assertThat(slot.getStatus()).isZero();
        assertThat(booking.getBookingStatus()).isEqualTo(5);
        verify(accountRepository).save(account);
        verify(doctorScheduleRepository).save(slot);
        verify(historyRepository).save(any(BookingStatusHistory.class));
        verify(bookingSsePublisher).publishArrivalsChanged("booking-1", 5, "doctor-1");
    }

    @Test
    void pendingSlotSelectionWithoutSlotDoesNotIncreaseCancelCount() {
        Account account = Account.builder().accountId("account-1").cancelCount(2).build();
        Booking booking = booking(account, 8, null);
        stubBookingAndAccount(booking, account);

        service.cancelBooking("booking-1", "account-1", request());

        assertThat(account.getCancelCount()).isEqualTo(2);
        assertThat(booking.getBookingStatus()).isEqualTo(5);
        verify(accountRepository, never()).save(any(Account.class));
        verify(doctorScheduleRepository, never()).save(any(DoctorSchedule.class));
        verify(historyRepository).save(any(BookingStatusHistory.class));
    }

    @Test
    void pendingPeriodicFollowUpWithoutSlotDoesNotIncreaseCancelCount() {
        Account account = Account.builder().accountId("account-1").cancelCount(2).build();
        Booking booking = booking(account, 0, null);
        stubBookingAndAccount(booking, account);

        service.cancelBooking("booking-1", "account-1", request());

        assertThat(account.getCancelCount()).isEqualTo(2);
        assertThat(booking.getBookingStatus()).isEqualTo(5);
        verify(accountRepository, never()).save(any(Account.class));
        verify(doctorScheduleRepository, never()).save(any(DoctorSchedule.class));
        verify(historyRepository).save(any(BookingStatusHistory.class));
    }

    // Tạo lịch điều trị thuộc đúng tài khoản để kiểm tra quy tắc đếm lần huỷ.
    private Booking booking(Account account, int status, DoctorSchedule slot) {
        return Booking.builder().bookingId("booking-1").bookingCode("AND-001")
                .bookingType(2).bookingStatus(status).doctorSchedule(slot)
                .patientProfile(PatientProfile.builder().account(account).build()).build();
    }

    // Hai repository cùng trả về các đối tượng đang được hàm huỷ cập nhật.
    private void stubBookingAndAccount(Booking booking, Account account) {
        when(bookingRepository.findByIdWithLock("booking-1")).thenReturn(Optional.of(booking));
        when(accountRepository.findById("account-1")).thenReturn(Optional.of(account));
    }

    // Lý do huỷ được giữ để hàm vẫn ghi lịch sử và thông báo như luồng thật.
    private CancelBookingRequest request() {
        CancelBookingRequest request = new CancelBookingRequest();
        request.setCancelReason("Đổi kế hoạch khám");
        return request;
    }
}
