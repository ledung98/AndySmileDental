package com.andysmiledental.api.service.impl.admin;

import com.andysmiledental.api.dto.request.admin.CancelBookingByAdminRequest;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.DoctorSchedule;
import com.andysmiledental.api.entity.PatientProfile;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.repository.AccountRepository;
import com.andysmiledental.api.repository.BookingRepository;
import com.andysmiledental.api.repository.BookingStatusHistoryRepository;
import com.andysmiledental.api.repository.DoctorScheduleRepository;
import com.andysmiledental.api.sse.BookingSsePublisher;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Kiểm tra quy tắc Admin hủy lịch (US-30).
 * AC1: không hủy được lịch Hoàn tất (4) hoặc Vắng mặt (6).
 * AC2: hủy lịch Đã đặt (1) thì chuyển sang Đã hủy (5), trả chỗ, không tăng số lần hủy của bệnh nhân.
 */
@ExtendWith(MockitoExtension.class)
class AdminBookingCancelRulesTest {

    @Mock BookingRepository bookingRepository;
    @Mock AccountRepository accountRepository;
    @Mock BookingStatusHistoryRepository bookingStatusHistoryRepository;
    @Mock DoctorScheduleRepository doctorScheduleRepository;
    @Mock BookingSsePublisher bookingSsePublisher;
    @InjectMocks AdminBookingServiceImpl service;

    private static CancelBookingByAdminRequest request() {
        CancelBookingByAdminRequest request = new CancelBookingByAdminRequest();
        request.setCancelReason("Phòng khám hủy do bảo trì");
        return request;
    }

    private static Booking bookingWithStatus(int status, DoctorSchedule schedule, Account patientAccount) {
        PatientProfile profile = PatientProfile.builder().account(patientAccount).build();
        return Booking.builder().bookingId("bk-1").bookingStatus(status)
                .doctorSchedule(schedule).patientProfile(profile).build();
    }

    @Test
    void adminCannotCancelCompletedBooking() {
        Booking done = bookingWithStatus(4, null, null);
        when(bookingRepository.findByIdWithLock("bk-1")).thenReturn(Optional.of(done));

        assertThatThrownBy(() -> service.cancelBooking("bk-1", request(), "admin-1"))
                .isInstanceOf(BadRequestException.class);
        verify(bookingRepository, never()).save(any());
        assertThat(done.getBookingStatus()).isEqualTo(4);
    }

    @Test
    void adminCannotCancelNoShowBooking() {
        Booking noShow = bookingWithStatus(6, null, null);
        when(bookingRepository.findByIdWithLock("bk-1")).thenReturn(Optional.of(noShow));

        assertThatThrownBy(() -> service.cancelBooking("bk-1", request(), "admin-1"))
                .isInstanceOf(BadRequestException.class);
        verify(bookingRepository, never()).save(any());
        assertThat(noShow.getBookingStatus()).isEqualTo(6);
    }

    @Test
    void adminCancelBookedSlotFreesSeatAndKeepsPatientCancelCount() {
        Staff doctor = Staff.builder().staffId("doctor-1").build();
        DoctorSchedule schedule = DoctorSchedule.builder().doctorScheduleId("ds-1")
                .doctor(doctor).currentSlots(2).status(1).build();
        Account patientAccount = Account.builder().accountId("patient-1").cancelCount(0).build();
        Booking booked = bookingWithStatus(1, schedule, patientAccount);
        Account admin = Account.builder().accountId("admin-1").build();

        when(bookingRepository.findByIdWithLock("bk-1")).thenReturn(Optional.of(booked));
        when(accountRepository.findById("admin-1")).thenReturn(Optional.of(admin));

        service.cancelBooking("bk-1", request(), "admin-1");

        assertThat(booked.getBookingStatus()).isEqualTo(5);
        assertThat(schedule.getCurrentSlots()).isEqualTo(1);
        assertThat(patientAccount.getCancelCount()).isZero();
        verify(accountRepository, never()).save(any());
        verify(bookingRepository).save(booked);
    }
}
