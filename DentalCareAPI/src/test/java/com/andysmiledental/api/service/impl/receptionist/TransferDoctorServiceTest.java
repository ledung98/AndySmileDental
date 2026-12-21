package com.andysmiledental.api.service.impl.receptionist;

import com.andysmiledental.api.constant.QueueEntryStatus;
import com.andysmiledental.api.dto.request.receptionist.TransferDoctorRequest;
import com.andysmiledental.api.entity.*;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.repository.*;
import com.andysmiledental.api.service.impl.shared.IdempotencyService;
import com.andysmiledental.api.service.impl.shared.QueueCommandService;
import com.andysmiledental.api.sse.BookingSsePublisher;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class TransferDoctorServiceTest {

    @Mock BookingRepository bookingRepository;
    @Mock BookingStatusHistoryRepository historyRepository;
    @Mock DoctorScheduleRepository scheduleRepository;
    @Mock AccountRepository accountRepository;
    @Mock QueueCommandService queueCommandService;
    @Mock QueueEntryRepository queueEntryRepository;
    @Mock IdempotencyService idempotencyService;
    @Mock BookingSsePublisher bookingSsePublisher;

    private ReceptionistBookingServiceImpl service;
    private Booking booking;
    private DoctorSchedule oldSchedule;
    private DoctorSchedule targetSchedule;
    private QueueEntry oldEntry;

    @BeforeEach
    void setUp() {
        service = new ReceptionistBookingServiceImpl(bookingRepository, historyRepository,
                scheduleRepository, accountRepository, queueCommandService,
                org.mockito.Mockito.mock(com.andysmiledental.api.repository.MedicalRecordRepository.class), queueEntryRepository, idempotencyService, bookingSsePublisher);
        LocalDate workDate = LocalDate.of(2026, 11, 17);
        oldSchedule = schedule("schedule-a", "doctor-a", workDate, 2, 4);
        targetSchedule = schedule("schedule-b", "doctor-b", workDate, 1, 4);
        Patient patient = Patient.builder().patientId("patient-1").patientCode("BN01")
                .fullName("Nguyễn Văn A").build();
        booking = Booking.builder().bookingId("booking-1").bookingCode("BK01")
                .bookingType(0).bookingStatus(1).paymentStatus(0)
                .patientProfile(PatientProfile.builder().patientProfileId("profile-1").patient(patient).build())
                .doctorSchedule(oldSchedule).build();
        oldEntry = QueueEntry.builder().queueEntryId("queue-old").booking(booking)
                .doctor(oldSchedule.getDoctor()).queueDate(workDate).queueNumber(3)
                .status(QueueEntryStatus.WAITING).build();
        lenient().when(bookingRepository.findByIdWithLock("booking-1")).thenReturn(Optional.of(booking));
        lenient().when(idempotencyService.begin(any(), eq("TRANSFER_DOCTOR"), any(), any()))
                .thenReturn(decision(false));
        lenient().when(scheduleRepository.findByIdWithLock("schedule-a")).thenReturn(Optional.of(oldSchedule));
        lenient().when(scheduleRepository.findByIdWithLock("schedule-b")).thenReturn(Optional.of(targetSchedule));
        lenient().when(bookingRepository.countReservationsByScheduleId("schedule-b")).thenReturn(1L);
        lenient().when(accountRepository.findById(any())).thenReturn(Optional.of(Account.builder().accountId("actor-1").build()));
    }

    /** BOOKED giữ trạng thái, đổi schedule và cập nhật hai currentSlots đúng một lần. */
    @Test
    void transferConfirmedUpdatesScheduleAndCapacityOnce() {
        service.transferDoctor("booking-1", request("schedule-b", "Điều phối"), "actor-1", "key-1");

        assertSame(targetSchedule, booking.getDoctorSchedule());
        assertEquals(1, booking.getBookingStatus());
        assertEquals(1, oldSchedule.getCurrentSlots());
        assertEquals(2, targetSchedule.getCurrentSlots());
        verify(scheduleRepository).save(oldSchedule);
        verify(scheduleRepository).save(targetSchedule);
        verify(queueCommandService, never()).transferCheckedInBooking(any(), any(), any(), any(), any(), any());
    }

    /** CHECKED_IN khóa QueueEntry WAITING, giữ checkedInAt/status và yêu cầu cấp QueueEntry mới. */
    @Test
    void transferCheckedInMovesQueueAndKeepsState() {
        LocalDateTime checkedInAt = LocalDateTime.of(2026, 11, 17, 8, 0);
        booking.setBookingStatus(2);
        booking.setCheckedInAt(checkedInAt);
        when(queueEntryRepository.findActiveByBookingIdWithLock(eq("booking-1"), anyList()))
                .thenReturn(Optional.of(oldEntry));

        service.transferDoctor("booking-1", request("schedule-b", "Bác sĩ bận"), "actor-1", "key-1");

        assertEquals(2, booking.getBookingStatus());
        assertEquals(checkedInAt, booking.getCheckedInAt());
        verify(queueCommandService).transferCheckedInBooking(eq(booking), eq(oldEntry),
                eq(targetSchedule.getDoctor()), any(Account.class), eq("Bác sĩ bận"), any());
    }

    /** Replay cùng key không cập nhật capacity, QueueEntry hoặc audit lần hai. */
    @Test
    void retrySameKeyHasNoSecondSideEffect() {
        when(idempotencyService.begin(any(), eq("TRANSFER_DOCTOR"), eq("key-1"), any()))
                .thenReturn(decision(false), decision(true));

        service.transferDoctor("booking-1", request("schedule-b", "Điều phối"), "actor-1", "key-1");
        service.transferDoctor("booking-1", request("schedule-b", "Điều phối"), "actor-1", "key-1");

        verify(scheduleRepository, times(1)).save(oldSchedule);
        verify(scheduleRepository, times(1)).save(targetSchedule);
        verify(historyRepository, times(1)).save(any());
        verify(idempotencyService, times(1)).succeed(any(), eq("BOOKING"), eq("booking-1"));
    }

    /** Cùng key nhưng target hoặc reason khác phải bị idempotency từ chối. */
    @Test
    void changedPayloadWithSameKeyIsRejected() {
        when(idempotencyService.begin(any(), eq("TRANSFER_DOCTOR"), eq("key-1"), any()))
                .thenThrow(new ConflictException("IDEMPOTENCY_KEY_REUSED"));
        assertThrows(ConflictException.class, () -> service.transferDoctor(
                "booking-1", request("schedule-b", "Lý do khác"), "actor-1", "key-1"));
        verify(scheduleRepository, never()).save(any());
    }

    /** Hai actor cùng key vẫn đi qua namespace actor độc lập. */
    @Test
    void sameKeyUsesIndependentActorNamespace() {
        service.transferDoctor("booking-1", request("schedule-b", "Điều phối"), "actor-1", "shared");
        booking.setDoctorSchedule(oldSchedule);
        oldSchedule.setCurrentSlots(2);
        targetSchedule.setCurrentSlots(1);
        service.transferDoctor("booking-1", request("schedule-b", "Điều phối"), "actor-2", "shared");

        verify(idempotencyService).begin(eq("actor-1"), eq("TRANSFER_DOCTOR"), eq("shared"), any());
        verify(idempotencyService).begin(eq("actor-2"), eq("TRANSFER_DOCTOR"), eq("shared"), any());
    }

    /** Lịch đích hết capacity phải dừng trước mọi write. */
    @Test
    void fullTargetRollsBackBeforeWrites() {
        when(bookingRepository.countReservationsByScheduleId("schedule-b")).thenReturn(4L);
        assertThrows(ConflictException.class, () -> service.transferDoctor(
                "booking-1", request("schedule-b", "Điều phối"), "actor-1", "key-1"));
        verify(scheduleRepository, never()).save(any());
        verify(bookingRepository, never()).save(any());
    }

    /** Booking hoặc QueueEntry IN_PROGRESS không được transfer. */
    @Test
    void inProgressStateIsRejected() {
        booking.setBookingStatus(3);
        assertThrows(ConflictException.class, () -> service.transferDoctor(
                "booking-1", request("schedule-b", "Điều phối"), "actor-1", "key-1"));
        verify(scheduleRepository, never()).findByIdWithLock(any());
    }

    /** Hai schedule phải được lock theo doctorScheduleId tăng dần. */
    @Test
    void schedulesAreLockedInAscendingIdOrder() {
        service.transferDoctor("booking-1", request("schedule-b", "Điều phối"), "actor-1", "key-1");
        InOrder order = inOrder(scheduleRepository);
        order.verify(scheduleRepository).findByIdWithLock("schedule-a");
        order.verify(scheduleRepository).findByIdWithLock("schedule-b");
    }

    /** Tạo lịch test hợp lệ và đã được Admin duyệt. */
    private DoctorSchedule schedule(String id, String doctorId, LocalDate date, int current, int max) {
        return DoctorSchedule.builder().doctorScheduleId(id)
                .doctor(Staff.builder().staffId(doctorId).fullName(doctorId).build())
                .workDate(date).currentSlots(current).maxSlots(max).status(0)
                .confirmStatus(2).active(true).build();
    }

    /** Tạo request transfer hợp lệ với consent đã xác nhận. */
    private TransferDoctorRequest request(String targetId, String reason) {
        TransferDoctorRequest request = new TransferDoctorRequest();
        request.setTargetScheduleId(targetId);
        request.setPatientConsent(true);
        request.setReason(reason);
        return request;
    }

    /** Tạo quyết định idempotency giả cho orchestration test. */
    private IdempotencyService.IdempotencyDecision decision(boolean replay) {
        return new IdempotencyService.IdempotencyDecision(mock(IdempotencyRecord.class), replay);
    }
}
