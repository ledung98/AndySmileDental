// FILE LƯU TẠM (J2). Đích sau khi duyệt: DentalCareAPI/src/test/java/com/andysmiledental/api/service/impl/patient/PatientBookingBoundaryTest.java
// Phạm vi: createBooking (các nhánh từ chối trước khi tạo), cancelBooking (quyền, trạng thái, giảm slot, tăng cancelCount).
// Chưa biên dịch. Cần kiểm tra setter của Account, CancelBookingRequest, DoctorSchedule khi copy vào src/test.
package com.andysmiledental.api.service.impl.patient;

import com.andysmiledental.api.dto.request.booking.CancelBookingRequest;
import com.andysmiledental.api.dto.request.booking.CreateBookingRequest;
import com.andysmiledental.api.entity.*;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.*;
import com.andysmiledental.api.service.impl.shared.CodeGenerator;
import com.andysmiledental.api.service.impl.shared.IdempotencyService;
import com.andysmiledental.api.service.interfaces.shared.INotificationService;
import com.andysmiledental.api.sse.BookingSsePublisher;
import com.andysmiledental.api.sse.NotificationSsePublisher;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PatientBookingBoundaryTest {

    @Mock DentalServiceRepository dentalServiceRepository;
    @Mock DoctorScheduleRepository doctorScheduleRepository;
    @Mock BookingRepository bookingRepository;
    @Mock CodeGenerator codeGenerator;
    @Mock PatientProfileRepository patientProfileRepository;
    @Mock BookingStatusHistoryRepository bookingStatusHistoryRepository;
    @Mock NotificationRepository notificationRepository;
    @Mock AccountRepository accountRepository;
    @Mock INotificationService notificationService;
    @Mock BookingSsePublisher bookingSsePublisher;
    @Mock NotificationSsePublisher notificationSsePublisher;
    @Mock IdempotencyService idempotencyService;

    @InjectMocks
    PatientBookingServiceImpl service;

    private static final String ACCOUNT_ID = "acc-001";
    private Account account;
    private PatientProfile ownProfile;
    private Booking booking;
    private DoctorSchedule schedule;

    @BeforeEach
    void setUp() {
        account = new Account();
        account.setAccountId(ACCOUNT_ID);
        account.setCancelCount(0);

        ownProfile = new PatientProfile();
        ownProfile.setPatientProfileId("profile-001");
        ownProfile.setAccount(account);

        schedule = new DoctorSchedule();
        schedule.setDoctorScheduleId("sched-001");
        // Khung giờ cách hiện tại 3 ngày, đủ xa mốc 2 giờ của CR-10 để các test huỷ giữ nguyên kỳ vọng
        schedule.setWorkDate(java.time.LocalDate.now().plusDays(3));
        schedule.setStartTime(java.time.LocalTime.of(9, 0));
        schedule.setCurrentSlots(2);
        schedule.setMaxSlots(5);
        schedule.setStatus(0);
        Staff doctor = new Staff();
        doctor.setStaffId("staff-001");
        schedule.setDoctor(doctor);
        schedule.setService(mock(DentalService.class));

        booking = Booking.builder()
                .bookingId("booking-001")
                .bookingCode("AND-001")
                .bookingType(1)
                .bookingStatus(1)
                .doctorSchedule(schedule)
                .patientProfile(ownProfile)
                .build();
    }

    /* ═══════════════════════════════════════════════════
       createBooking: các nhánh từ chối trước khi tạo Booking
       ═══════════════════════════════════════════════════ */

    @Test
    @DisplayName("B1.1 createBooking từ chối tài khoản đang bị khóa do bỏ hẹn")
    void createBooking_lockedAccount_rejected() {
        account.setLocked(true);
        when(accountRepository.findById(ACCOUNT_ID)).thenReturn(Optional.of(account));

        CreateBookingRequest req = new CreateBookingRequest();
        assertThatThrownBy(() -> service.createBooking(req, ACCOUNT_ID, null))
                .isInstanceOf(BadRequestException.class);
        verify(bookingRepository, never()).save(any());
    }

    @Test
    @DisplayName("B1.2 createBooking với hồ sơ đã xóa thì từ chối")
    void createBooking_deletedProfile_rejected() {
        when(accountRepository.findById(ACCOUNT_ID)).thenReturn(Optional.of(account));
        ownProfile.setDeleted(true);
        when(patientProfileRepository.findById("profile-001")).thenReturn(Optional.of(ownProfile));

        CreateBookingRequest req = new CreateBookingRequest();
        req.setPatientProfileId("profile-001");
        assertThatThrownBy(() -> service.createBooking(req, ACCOUNT_ID, null))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("B1.3 createBooking với hồ sơ của tài khoản khác thì từ chối quyền")
    void createBooking_profileOfOtherAccount_denied() {
        when(accountRepository.findById(ACCOUNT_ID)).thenReturn(Optional.of(account));
        Account other = new Account();
        other.setAccountId("acc-999");
        ownProfile.setAccount(other);
        when(patientProfileRepository.findById("profile-001")).thenReturn(Optional.of(ownProfile));

        CreateBookingRequest req = new CreateBookingRequest();
        req.setPatientProfileId("profile-001");
        assertThatThrownBy(() -> service.createBooking(req, ACCOUNT_ID, null))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    @DisplayName("B1.4 createBooking khi hồ sơ đã có lịch hẹn đang hoạt động thì báo xung đột")
    void createBooking_activeBookingExists_conflict() {
        when(accountRepository.findById(ACCOUNT_ID)).thenReturn(Optional.of(account));
        when(patientProfileRepository.findById("profile-001")).thenReturn(Optional.of(ownProfile));
        when(bookingRepository.countActiveBookingByProfile(eq("profile-001"), any())).thenReturn(1L);

        CreateBookingRequest req = new CreateBookingRequest();
        req.setPatientProfileId("profile-001");
        assertThatThrownBy(() -> service.createBooking(req, ACCOUNT_ID, null))
                .isInstanceOf(ConflictException.class);
        verify(bookingRepository, never()).save(any());
    }

    @Test
    @DisplayName("B1.5 createBooking với loại lịch ngoài 0, 1, 2 thì từ chối")
    void createBooking_invalidBookingType_rejected() {
        when(accountRepository.findById(ACCOUNT_ID)).thenReturn(Optional.of(account));
        when(patientProfileRepository.findById("profile-001")).thenReturn(Optional.of(ownProfile));
        when(bookingRepository.countActiveBookingByProfile(eq("profile-001"), any())).thenReturn(0L);

        CreateBookingRequest req = new CreateBookingRequest();
        req.setPatientProfileId("profile-001");
        req.setBookingType(9);
        assertThatThrownBy(() -> service.createBooking(req, ACCOUNT_ID, null))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("B1.6 createBooking khám thường không chọn slot thì yêu cầu chọn slot")
    void createBooking_regularWithoutSlot_rejected() {
        when(accountRepository.findById(ACCOUNT_ID)).thenReturn(Optional.of(account));
        when(patientProfileRepository.findById("profile-001")).thenReturn(Optional.of(ownProfile));
        when(bookingRepository.countActiveBookingByProfile(eq("profile-001"), any())).thenReturn(0L);

        CreateBookingRequest req = new CreateBookingRequest();
        req.setPatientProfileId("profile-001");
        req.setBookingType(1);
        req.setDoctorScheduleId(null);
        assertThatThrownBy(() -> service.createBooking(req, ACCOUNT_ID, null))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("B1.7 createBooking tư vấn không chọn ngày thì yêu cầu chọn ngày")
    void createBooking_consultationWithoutDate_rejected() {
        when(accountRepository.findById(ACCOUNT_ID)).thenReturn(Optional.of(account));
        when(patientProfileRepository.findById("profile-001")).thenReturn(Optional.of(ownProfile));
        when(bookingRepository.countActiveBookingByProfile(eq("profile-001"), any())).thenReturn(0L);

        CreateBookingRequest req = new CreateBookingRequest();
        req.setPatientProfileId("profile-001");
        req.setBookingType(0);
        req.setWorkDate(null);
        assertThatThrownBy(() -> service.createBooking(req, ACCOUNT_ID, null))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("B1.8 createBooking khung đã đầy thì báo xung đột")
    void createBooking_fullSlot_conflict() {
        when(accountRepository.findById(ACCOUNT_ID)).thenReturn(Optional.of(account));
        when(patientProfileRepository.findById("profile-001")).thenReturn(Optional.of(ownProfile));
        when(bookingRepository.countActiveBookingByProfile(eq("profile-001"), any())).thenReturn(0L);
        when(doctorScheduleRepository.findByIdWithLock("sched-001")).thenReturn(Optional.of(schedule));
        when(bookingRepository.countReservationsByScheduleId("sched-001")).thenReturn(5L);

        CreateBookingRequest req = new CreateBookingRequest();
        req.setPatientProfileId("profile-001");
        req.setBookingType(1);
        req.setDoctorScheduleId("sched-001");
        assertThatThrownBy(() -> service.createBooking(req, ACCOUNT_ID, null))
                .isInstanceOf(ConflictException.class);
    }

    /* ═══════════════════════════════════════════════════
       cancelBooking: quyền, trạng thái, cập nhật slot và số lần hủy
       ═══════════════════════════════════════════════════ */

    @Test
    @DisplayName("B2.1 cancelBooking của booking không thuộc tài khoản đăng nhập thì từ chối")
    void cancelBooking_notOwner_denied() {
        when(bookingRepository.findByIdWithLock("booking-001")).thenReturn(Optional.of(booking));

        CancelBookingRequest req = new CancelBookingRequest();
        req.setCancelReason("Bận");
        assertThatThrownBy(() -> service.cancelBooking("booking-001", "acc-999", req))
                .isInstanceOf(AccessDeniedException.class);
        verify(bookingRepository, never()).save(any());
    }

    @Test
    @DisplayName("B2.2 cancelBooking khi trạng thái đã khám (3) thì từ chối")
    void cancelBooking_completedStatus_rejected() {
        booking.setBookingStatus(3);
        when(bookingRepository.findByIdWithLock("booking-001")).thenReturn(Optional.of(booking));

        CancelBookingRequest req = new CancelBookingRequest();
        req.setCancelReason("Bận");
        assertThatThrownBy(() -> service.cancelBooking("booking-001", ACCOUNT_ID, req))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("B2.3 cancelBooking đã đặt (1) giảm currentSlots, chuyển FULL về AVAILABLE và tăng cancelCount")
    void cancelBooking_booked_releasesSlotAndCountsCancel() {
        schedule.setStatus(1);
        when(bookingRepository.findByIdWithLock("booking-001")).thenReturn(Optional.of(booking));
        when(accountRepository.findById(ACCOUNT_ID)).thenReturn(Optional.of(account));

        CancelBookingRequest req = new CancelBookingRequest();
        req.setCancelReason("Bận");
        service.cancelBooking("booking-001", ACCOUNT_ID, req);

        org.assertj.core.api.Assertions.assertThat(schedule.getCurrentSlots()).isEqualTo(1);
        org.assertj.core.api.Assertions.assertThat(schedule.getStatus()).isEqualTo(0);
        org.assertj.core.api.Assertions.assertThat(account.getCancelCount()).isEqualTo(1);
        verify(doctorScheduleRepository).save(schedule);
    }

    @Test
    @DisplayName("B2.4 cancelBooking lịch tư vấn (type 0) không tăng cancelCount")
    void cancelBooking_consultation_doesNotCountCancel() {
        booking.setBookingType(0);
        when(bookingRepository.findByIdWithLock("booking-001")).thenReturn(Optional.of(booking));
        when(accountRepository.findById(ACCOUNT_ID)).thenReturn(Optional.of(account));

        CancelBookingRequest req = new CancelBookingRequest();
        req.setCancelReason("Bận");
        service.cancelBooking("booking-001", ACCOUNT_ID, req);

        org.assertj.core.api.Assertions.assertThat(account.getCancelCount()).isEqualTo(0);
        verify(accountRepository, never()).save(account);
    }

    @Test
    @DisplayName("B2.5 cancelBooking khi tài khoản không tồn tại thì báo NotFound")
    void cancelBooking_accountMissing_notFound() {
        when(bookingRepository.findByIdWithLock("booking-001")).thenReturn(Optional.of(booking));
        when(accountRepository.findById(ACCOUNT_ID)).thenReturn(Optional.empty());

        CancelBookingRequest req = new CancelBookingRequest();
        req.setCancelReason("Bận");
        assertThatThrownBy(() -> service.cancelBooking("booking-001", ACCOUNT_ID, req))
                .isInstanceOf(NotFoundException.class);
    }
}
