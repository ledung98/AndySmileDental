package com.andysmiledental.api.service.impl.receptionist;

import com.andysmiledental.api.dto.request.receptionist.CancelAfterCheckInRequest;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.DoctorSchedule;
import com.andysmiledental.api.entity.Patient;
import com.andysmiledental.api.entity.PatientProfile;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.repository.AccountRepository;
import com.andysmiledental.api.repository.BookingRepository;
import com.andysmiledental.api.repository.BookingStatusHistoryRepository;
import com.andysmiledental.api.repository.DoctorScheduleRepository;
import com.andysmiledental.api.repository.QueueEntryRepository;
import com.andysmiledental.api.service.impl.shared.IdempotencyService;
import com.andysmiledental.api.service.impl.shared.QueueCommandService;
import com.andysmiledental.api.sse.BookingSsePublisher;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CancelAfterCheckInServiceTest {

    @Mock private BookingRepository bookingRepository;
    @Mock private BookingStatusHistoryRepository bookingStatusHistoryRepository;
    @Mock private DoctorScheduleRepository doctorScheduleRepository;
    @Mock private AccountRepository accountRepository;
    @Mock private QueueCommandService queueCommandService;
    @Mock private QueueEntryRepository queueEntryRepository;
    @Mock private IdempotencyService idempotencyService;
    @Mock private BookingSsePublisher bookingSsePublisher;

    private ReceptionistBookingServiceImpl service;
    private Booking booking;
    private DoctorSchedule schedule;
    private Account actor;

    @BeforeEach
    void setUp() {
        service = new ReceptionistBookingServiceImpl(
                bookingRepository,
                bookingStatusHistoryRepository,
                doctorScheduleRepository,
                accountRepository,
                queueCommandService,
                org.mockito.Mockito.mock(com.andysmiledental.api.repository.MedicalRecordRepository.class),
                queueEntryRepository,
                idempotencyService,
                bookingSsePublisher);
        actor = Account.builder().accountId("actor-1").build();
        Staff doctor = Staff.builder().staffId("doctor-1").fullName("Bác sĩ Một").build();
        schedule = DoctorSchedule.builder()
                .doctorScheduleId("schedule-1")
                .doctor(doctor)
                .currentSlots(2)
                .status(1)
                .build();
        Patient patient = Patient.builder()
                .patientId("patient-1")
                .patientCode("BN001")
                .fullName("Nguyễn Văn A")
                .build();
        PatientProfile profile = PatientProfile.builder()
                .patientProfileId("profile-1")
                .patient(patient)
                .build();
        booking = Booking.builder()
                .bookingId("booking-1")
                .bookingCode("BK001")
                .bookingStatus(2)
                .bookingType(0)
                .paymentStatus(0)
                .checkedInAt(LocalDateTime.of(2026, 11, 16, 8, 0))
                .doctorSchedule(schedule)
                .patientProfile(profile)
                .build();
        when(bookingRepository.findByIdWithLock("booking-1")).thenReturn(Optional.of(booking));
        when(accountRepository.findById("actor-1")).thenReturn(Optional.of(actor));
        // lenient: khi cập nhật hàng đợi lỗi, service dừng trước bước khóa slot nên có test không dùng stub này
        lenient().when(doctorScheduleRepository.findByIdWithLock("schedule-1")).thenReturn(Optional.of(schedule));
    }

    /** Retry cùng key và payload phải replay trước state validation, không ghi side effect lần hai. */
    @Test
    void sameKeyAndPayloadCancelOnlyOnce() {
        var first = decision(false);
        var replay = decision(true);
        when(idempotencyService.begin(eq("actor-1"), eq("CANCEL_AFTER_CHECK_IN"), eq("key-1"), any()))
                .thenReturn(first, replay);

        service.cancelAfterCheckIn("booking-1", request("  Bệnh nhân về trước  "), "actor-1", "key-1");
        service.cancelAfterCheckIn("booking-1", request("Bệnh nhân về trước"), "actor-1", "key-1");

        verify(queueCommandService, times(1)).markCancelledAfterCheckIn(eq(booking), eq(actor),
                eq("Bệnh nhân về trước"), any());
        verify(doctorScheduleRepository, times(1)).save(schedule);
        verify(bookingStatusHistoryRepository, times(1)).save(any());
        verify(idempotencyService, times(1)).succeed(first, "BOOKING", "booking-1");
        assertEquals(1, schedule.getCurrentSlots());
        assertEquals(5, booking.getBookingStatus());
    }

    /** Cùng key nhưng reason canonical khác phải bị từ chối trước khi command chạy lại. */
    @Test
    void sameKeyWithDifferentReasonIsRejected() {
        var first = decision(false);
        when(idempotencyService.begin(eq("actor-1"), eq("CANCEL_AFTER_CHECK_IN"), eq("key-1"), any()))
                .thenReturn(first)
                .thenThrow(new ConflictException("IDEMPOTENCY_KEY_REUSED"));

        service.cancelAfterCheckIn("booking-1", request("Lý do một"), "actor-1", "key-1");

        assertThrows(ConflictException.class, () -> service.cancelAfterCheckIn(
                "booking-1", request("Lý do hai"), "actor-1", "key-1"));
        verify(queueCommandService, times(1)).markCancelledAfterCheckIn(any(), any(), any(), any());
    }

    /** Retry không được giảm currentSlots lần hai. */
    @Test
    void retryDoesNotDecreaseCurrentSlotsTwice() {
        when(idempotencyService.begin(any(), any(), any(), any()))
                .thenReturn(decision(false), decision(true));

        service.cancelAfterCheckIn("booking-1", request("Có việc đột xuất"), "actor-1", "key-1");
        service.cancelAfterCheckIn("booking-1", request("Có việc đột xuất"), "actor-1", "key-1");

        assertEquals(1, schedule.getCurrentSlots());
        verify(doctorScheduleRepository, times(1)).save(schedule);
    }

    /** Retry không được ghi thêm BookingStatusHistory. */
    @Test
    void retryDoesNotWriteAdditionalBookingHistory() {
        when(idempotencyService.begin(any(), any(), any(), any()))
                .thenReturn(decision(false), decision(true));

        service.cancelAfterCheckIn("booking-1", request("Có việc đột xuất"), "actor-1", "key-1");
        service.cancelAfterCheckIn("booking-1", request("Có việc đột xuất"), "actor-1", "key-1");

        verify(bookingStatusHistoryRepository, times(1)).save(any());
    }

    /** Retry không gọi Queue command nên không thể ghi thêm Queue audit. */
    @Test
    void retryDoesNotWriteAdditionalQueueAudit() {
        when(idempotencyService.begin(any(), any(), any(), any()))
                .thenReturn(decision(false), decision(true));

        service.cancelAfterCheckIn("booking-1", request("Có việc đột xuất"), "actor-1", "key-1");
        service.cancelAfterCheckIn("booking-1", request("Có việc đột xuất"), "actor-1", "key-1");

        verify(queueCommandService, times(1)).markCancelledAfterCheckIn(any(), any(), any(), any());
    }

    /** Hai actor dùng cùng chuỗi key vẫn được chuyển vào hai namespace idempotency độc lập. */
    @Test
    void sameKeyFromDifferentActorsDoesNotReplayAcrossActors() {
        Account otherActor = Account.builder().accountId("actor-2").build();
        when(accountRepository.findById("actor-2")).thenReturn(Optional.of(otherActor));
        when(idempotencyService.begin(eq("actor-1"), any(), eq("shared-key"), any()))
                .thenReturn(decision(false));
        when(idempotencyService.begin(eq("actor-2"), any(), eq("shared-key"), any()))
                .thenReturn(decision(false));

        service.cancelAfterCheckIn("booking-1", request("Rời phòng khám"), "actor-1", "shared-key");
        booking.setBookingStatus(2);
        schedule.setCurrentSlots(1);
        service.cancelAfterCheckIn("booking-1", request("Rời phòng khám"), "actor-2", "shared-key");

        verify(idempotencyService).begin(eq("actor-1"), any(), eq("shared-key"), any());
        verify(idempotencyService).begin(eq("actor-2"), any(), eq("shared-key"), any());
    }

    /** Khi Queue command thất bại, các bước ghi Booking, schedule, history và idempotency không được chạy. */
    @Test
    void commandFailureDoesNotCommitFollowingWrites() {
        when(idempotencyService.begin(any(), any(), any(), any())).thenReturn(decision(false));
        doThrow(new IllegalStateException("Lỗi ghi Queue audit"))
                .when(queueCommandService).markCancelledAfterCheckIn(any(), any(), any(), any());

        assertThrows(IllegalStateException.class, () -> service.cancelAfterCheckIn(
                "booking-1", request("Rời phòng khám"), "actor-1", "key-1"));

        verify(doctorScheduleRepository, never()).save(any());
        verify(bookingRepository, never()).save(any());
        verify(bookingStatusHistoryRepository, never()).save(any());
        verify(idempotencyService, never()).succeed(any(), any(), any());
        assertEquals(2, booking.getBookingStatus());
    }

    /** QueueEntry đã IN_PROGRESS phải làm command cancel dừng và không ghi các bảng còn lại. */
    @Test
    void cannotCancelWhenQueueEntryIsInProgress() {
        when(idempotencyService.begin(any(), any(), any(), any())).thenReturn(decision(false));
        doThrow(new ConflictException("Bệnh nhân không còn ở trạng thái chờ"))
                .when(queueCommandService).markCancelledAfterCheckIn(any(), any(), any(), any());

        assertThrows(ConflictException.class, () -> service.cancelAfterCheckIn(
                "booking-1", request("Rời phòng khám"), "actor-1", "key-1"));

        verify(doctorScheduleRepository, never()).save(any());
        verify(bookingStatusHistoryRepository, never()).save(any());
    }

    /** Tạo request hợp lệ cho từng test case. */
    private CancelAfterCheckInRequest request(String reason) {
        CancelAfterCheckInRequest request = new CancelAfterCheckInRequest();
        request.setReason(reason);
        return request;
    }

    /** Tạo quyết định idempotency giả để tập trung kiểm tra orchestration của command. */
    private IdempotencyService.IdempotencyDecision decision(boolean replay) {
        return new IdempotencyService.IdempotencyDecision(mock(com.andysmiledental.api.entity.IdempotencyRecord.class), replay);
    }
}
