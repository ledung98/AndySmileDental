package com.andysmiledental.api.service.impl.patient;

import com.andysmiledental.api.dto.request.booking.CancelBookingRequest;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.BookingStatusHistory;
import com.andysmiledental.api.entity.DoctorSchedule;
import com.andysmiledental.api.entity.PatientProfile;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.exception.BadRequestException;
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

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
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
                .workDate(LocalDate.now().plusDays(3)).startTime(LocalTime.of(9, 0))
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

    // CR-10 (DEF-06): còn dưới 2 giờ thì bệnh nhân không tự huỷ được, không đổi slot hay số lần huỷ
    @Test
    void def06_cancelLessThanTwoHoursBeforeSlotIsRejected() {
        Account account = Account.builder().accountId("account-1").cancelCount(2).build();
        DoctorSchedule slot = slotStartingAt(LocalDateTime.now().plusMinutes(90));
        Booking booking = booking(account, 1, slot);
        when(bookingRepository.findByIdWithLock("booking-1")).thenReturn(Optional.of(booking));

        assertThatThrownBy(() -> service.cancelBooking("booking-1", "account-1", request()))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("ít nhất 2 giờ");
        assertThat(booking.getBookingStatus()).isEqualTo(1);
        assertThat(slot.getCurrentSlots()).isEqualTo(1);
        verify(accountRepository, never()).save(any(Account.class));
        verify(bookingRepository, never()).save(any(Booking.class));
    }

    @Test
    void def06_cancelAfterSlotStartIsRejected() {
        Account account = Account.builder().accountId("account-1").cancelCount(0).build();
        Booking booking = booking(account, 1, slotStartingAt(LocalDateTime.now().minusMinutes(10)));
        when(bookingRepository.findByIdWithLock("booking-1")).thenReturn(Optional.of(booking));

        assertThatThrownBy(() -> service.cancelBooking("booking-1", "account-1", request()))
                .isInstanceOf(BadRequestException.class);
        assertThat(booking.getBookingStatus()).isEqualTo(1);
    }

    @Test
    void def06_cancelMoreThanTwoHoursBeforeSlotIsAccepted() {
        Account account = Account.builder().accountId("account-1").cancelCount(0).build();
        Booking booking = booking(account, 1, slotStartingAt(LocalDateTime.now().plusMinutes(125)));
        stubBookingAndAccount(booking, account);

        service.cancelBooking("booking-1", "account-1", request());

        assertThat(booking.getBookingStatus()).isEqualTo(5);
    }

    // Khung giờ bắt đầu đúng thời điểm truyền vào, dùng cho quy tắc huỷ trước 2 giờ.
    private DoctorSchedule slotStartingAt(LocalDateTime start) {
        return DoctorSchedule.builder()
                .doctorScheduleId("slot-1").doctor(Staff.builder().staffId("doctor-1").build())
                .workDate(start.toLocalDate()).startTime(start.toLocalTime())
                .currentSlots(1).status(1).build();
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
