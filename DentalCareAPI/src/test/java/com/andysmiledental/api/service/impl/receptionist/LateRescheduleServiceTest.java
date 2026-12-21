package com.andysmiledental.api.service.impl.receptionist;

import com.andysmiledental.api.dto.request.receptionist.LateRescheduleRequest;
import com.andysmiledental.api.constant.QueueEntryStatus;
import com.andysmiledental.api.entity.*;
import com.andysmiledental.api.exception.BadRequestException;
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
import org.mockito.ArgumentCaptor;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class LateRescheduleServiceTest {
    @Mock BookingRepository bookings;
    @Mock BookingStatusHistoryRepository histories;
    @Mock DoctorScheduleRepository schedules;
    @Mock AccountRepository accounts;
    @Mock QueueCommandService queue;
    @Mock QueueEntryRepository entries;
    @Mock QueueCounterRepository counters;
    @Mock QueueAuditEventRepository audits;
    @Mock IdempotencyService idempotency;
    @Mock BookingSsePublisher sse;

    private ReceptionistBookingServiceImpl service;
    private Booking booking;
    private DoctorSchedule origin;
    private DoctorSchedule target;
    private LocalDateTime clock;

    @BeforeEach
    void setUp() {
        service = new ReceptionistBookingServiceImpl(bookings, histories, schedules,
                accounts, queue, org.mockito.Mockito.mock(com.andysmiledental.api.repository.MedicalRecordRepository.class), entries, idempotency, sse);
        clock = LocalDateTime.now().withSecond(0).withNano(0);
        origin = slot("a", "doctor-a", 1, clock.minusHours(1), 1, 2);
        target = slot("b", "doctor-a", 1, clock.plusHours(1), 0, 2);
        Patient patient = Patient.builder().patientId("patient").fullName("Nguyễn Văn A").build();
        PatientProfile profile = PatientProfile.builder().patientProfileId("profile")
                .patient(patient).build();
        booking = Booking.builder().bookingId("booking").bookingStatus(1)
                .patientProfile(profile).doctorSchedule(origin).build();
        when(bookings.findById("booking")).thenReturn(Optional.of(booking));
        when(bookings.findByIdWithLock("booking")).thenReturn(Optional.of(booking));
        when(idempotency.begin(any(), eq("LATE_RESCHEDULE"), any(), any()))
                .thenReturn(new IdempotencyService.IdempotencyDecision(mock(IdempotencyRecord.class), false));
        when(schedules.findByIdWithLock("a")).thenReturn(Optional.of(origin));
        when(schedules.findByIdWithLock("b")).thenReturn(Optional.of(target));
        when(bookings.countReservationsByScheduleId("a")).thenReturn(0L);
        when(bookings.countReservationsByScheduleId("b")).thenReturn(0L, 1L);
        when(accounts.findById("actor")).thenReturn(Optional.of(Account.builder().accountId("actor").build()));
    }

    /** Dời khung và check-in dùng số booking thực dù currentSlots cũ bị lệch. */
    @Test
    void movesAndChecksInWithActualCounts() {
        service = serviceWithRealQueue();
        origin.setCurrentSlots(99);
        target.setCurrentSlots(99);
        service.lateReschedule("booking", request("b"), "actor", "key");
        assertSame(target, booking.getDoctorSchedule());
        assertEquals(2, booking.getBookingStatus());
        assertNotNull(booking.getCheckedInAt());
        assertEquals(0, origin.getCurrentSlots());
        assertEquals(1, target.getCurrentSlots());
        QueueEntry entry = captureQueueEntry();
        assertEquals(QueueEntryStatus.WAITING, entry.getStatus());
        assertFalse(entry.isLate());
        assertEquals(0, entry.getLateMinutes());
        verify(histories).save(argThat(h -> h.getOldStatus() == 1 && h.getNewStatus() == 2
                && h.getNote().contains("Đến trễ")));
        InOrder order = inOrder(schedules);
        order.verify(schedules).findByIdWithLock("a");
        order.verify(schedules).findByIdWithLock("b");
    }

    /** Khung gốc bị khóa giữ nguyên status sau khi cập nhật số đặt thực. */
    @Test
    void lockedOriginKeepsStatus() {
        origin.setStatus(2);
        service.lateReschedule("booking", request("b"), "actor", "key");
        assertEquals(2, origin.getStatus());
    }

    /** Khung khác dịch vụ không được nhận booking. */
    @Test
    void rejectsDifferentService() {
        target.setService(DentalService.builder().serviceId(2).serviceName("Khác").build());
        assertThrows(BadRequestException.class, () -> execute(request("b")));
        assertNoWrites();
    }

    /** Khung đã bắt đầu phải dùng nhánh thêm chỗ. */
    @Test
    void rejectsStartedNormalTarget() {
        target.setStartTime(clock.minusMinutes(2).toLocalTime());
        assertEquals("Khung này vừa bắt đầu, vui lòng chọn khung khác",
                assertThrows(ConflictException.class, () -> execute(request("b"))).getMessage());
        assertNoWrites();
    }

    /** Khung đầy theo booking thực trả 409 dù currentSlots vẫn còn chỗ. */
    @Test
    void rejectsFullNormalTarget() {
        target.setCurrentSlots(0);
        when(bookings.countReservationsByScheduleId("b")).thenReturn(2L);
        assertEquals("Khung này vừa hết chỗ, vui lòng chọn khung khác",
                assertThrows(ConflictException.class, () -> execute(request("b"))).getMessage());
        assertNoWrites();
    }

    /** Đổi bác sĩ cần bệnh nhân đồng ý; khung bác sĩ khác phải đã xác nhận. */
    @Test
    void rejectsOtherDoctorWithoutConsentOrConfirmation() {
        target.setDoctor(Staff.builder().staffId("doctor-b").fullName("BS B").build());
        assertThrows(BadRequestException.class, () -> execute(request("b")));
        target.setConfirmStatus(0);
        LateRescheduleRequest consented = request("b");
        consented.setPatientConsent(true);
        assertThrows(BadRequestException.class, () -> execute(consented));
        assertNoWrites();
    }

    /** Booking khác BOOKED hoặc khác ngày không được mở board hay dời. */
    @Test
    void rejectsInvalidBookingStateAndDay() {
        booking.setBookingStatus(2);
        assertThrows(BadRequestException.class, () -> service.getRescheduleBoard("booking"));
        assertThrows(BadRequestException.class, () -> execute(request("b")));
        booking.setBookingStatus(1);
        origin.setWorkDate(clock.minusDays(1).toLocalDate());
        assertThrows(BadRequestException.class, () -> service.getRescheduleBoard("booking"));
        assertThrows(BadRequestException.class, () -> execute(request("b")));
        assertNoWrites();
    }

    /** Trễ đúng 10 phút bị chặn, từ 11 phút được phép. */
    @Test
    void thresholdUsesWholeMinutes() {
        origin.setStartTime(clock.minusMinutes(10).toLocalTime());
        assertThrows(BadRequestException.class, () -> service.getRescheduleBoard("booking"));
        assertThrows(BadRequestException.class, () -> execute(request("b")));
        origin.setStartTime(clock.minusMinutes(11).toLocalTime());
        assertNotNull(service.getRescheduleBoard("booking"));
        execute(request("b"));
        assertEquals(2, booking.getBookingStatus());
    }

    /** Replay cùng key trở về kết quả cũ trước khi kiểm trạng thái hay tăng chỗ. */
    @Test
    void replayDoesNotAddCapacityTwice() {
        target.setCurrentSlots(2);
        when(bookings.countReservationsByScheduleId("b")).thenReturn(2L, 3L);
        when(idempotency.begin(any(), eq("LATE_RESCHEDULE"), eq("key"), any()))
                .thenReturn(decision(false), decision(true));
        LateRescheduleRequest request = request("b");
        request.setExtraSlot(true);
        request.setDoctorAgreed(true);
        execute(request);
        execute(request);
        assertEquals(3, target.getMaxSlots());
        verify(queue, times(1)).createForCheckIn(any(), any(), any());
        verify(idempotency, times(1)).succeed(any(), eq("BOOKING"), eq("booking"));
    }

    /** Cùng key đổi target, consent hoặc reason bị từ chối trước mọi ghi. */
    @Test
    void changedPayloadDoesNotMutateBooking() {
        when(idempotency.begin(any(), eq("LATE_RESCHEDULE"), eq("key"), any()))
                .thenThrow(new ConflictException("IDEMPOTENCY_KEY_REUSED"));
        LateRescheduleRequest newTarget = request("another");
        LateRescheduleRequest newConsent = request("b");
        newConsent.setPatientConsent(true);
        LateRescheduleRequest newReason = request("b");
        newReason.setReason("Khác");
        for (LateRescheduleRequest changed : List.of(newTarget, newConsent, newReason)) {
            assertThrows(ConflictException.class, () -> execute(changed));
        }
        ArgumentCaptor<String> payloads = ArgumentCaptor.forClass(String.class);
        verify(idempotency, times(3)).begin(eq("actor"), eq("LATE_RESCHEDULE"), eq("key"),
                payloads.capture());
        assertEquals(3, payloads.getAllValues().stream().distinct().count());
        assertNoWrites();
    }

    /** Board loại bác sĩ khác chưa xác nhận dù có chỗ và đúng dịch vụ. */
    @Test
    void boardExcludesUnconfirmedOtherDoctor() {
        DoctorSchedule other = slot("c", "doctor-b", 1, clock.plusHours(2), 0, 2);
        other.setConfirmStatus(0);
        when(schedules.findDailyBoardSlotsForDoctor(any(), any())).thenReturn(List.of(origin));
        when(schedules.findDailyBoardSlotsForOtherDoctors(any(), any(), any())).thenReturn(List.of(other));
        when(bookings.countReservationsByScheduleIds(any())).thenReturn(List.of());
        var board = service.getRescheduleBoard("booking");
        assertTrue(board.otherDoctors().isEmpty());
        assertNull(board.suggestion());
    }

    /** Thêm chỗ vào khung đầy tăng đúng một chỗ. */
    @Test
    void extraSlotRaisesCapacityOnce() {
        when(bookings.countReservationsByScheduleId("b")).thenReturn(2L, 3L);
        LateRescheduleRequest request = request("b");
        request.setExtraSlot(true);
        request.setDoctorAgreed(true);
        execute(request);
        assertEquals(3, target.getMaxSlots());
        assertEquals(3, target.getCurrentSlots());
        assertEquals(1, target.getStatus());
    }

    /** Khung đang diễn ra còn chỗ giữ nguyên sức chứa và vẫn dùng hàng chờ chung. */
    @Test
    void extraSlotIntoOngoingKeepsCapacity() {
        service = serviceWithRealQueue();
        target.setStartTime(clock.minusMinutes(15).toLocalTime());
        target.setEndTime(clock.plusMinutes(15).toLocalTime());
        LateRescheduleRequest request = request("b");
        request.setExtraSlot(true);
        request.setDoctorAgreed(true);
        execute(request);
        assertEquals(2, target.getMaxSlots());
        QueueEntry entry = captureQueueEntry();
        assertTrue(entry.isLate());
        assertTrue(entry.getLateMinutes() > 10);
    }

    /** Thiếu đồng ý của bác sĩ không được tăng sức chứa. */
    @Test
    void extraSlotRequiresDoctorAgreement() {
        LateRescheduleRequest request = request("b");
        request.setExtraSlot(true);
        assertEquals("Cần xác nhận bác sĩ đã đồng ý nhận thêm",
                assertThrows(BadRequestException.class, () -> execute(request)).getMessage());
        assertNoWrites();
    }

    /** Nhánh thêm chỗ không áp dụng cho bác sĩ khác, LOCKED, đã qua hoặc khung gốc. */
    @Test
    void extraSlotRejectsInvalidTargets() {
        LateRescheduleRequest request = request("b");
        request.setExtraSlot(true);
        request.setDoctorAgreed(true);
        target.setDoctor(Staff.builder().staffId("doctor-b").build());
        assertThrows(BadRequestException.class, () -> execute(request));
        target.setDoctor(origin.getDoctor());
        target.setStatus(2);
        assertThrows(BadRequestException.class, () -> execute(request));
        target.setStatus(0);
        target.setEndTime(clock.minusMinutes(1).toLocalTime());
        assertThrows(BadRequestException.class, () -> execute(request));
        request.setTargetScheduleId("a");
        assertThrows(BadRequestException.class, () -> execute(request));
        assertNoWrites();
    }

    /** Dữ liệu đã vượt chỗ không thể chữa bằng cách cộng thêm một. */
    @Test
    void extraSlotRejectsOverCapacity() {
        when(bookings.countReservationsByScheduleId("b")).thenReturn(3L);
        LateRescheduleRequest request = request("b");
        request.setExtraSlot(true);
        request.setDoctorAgreed(true);
        assertThrows(ConflictException.class, () -> execute(request));
        assertEquals(2, target.getMaxSlots());
        assertNoWrites();
    }

    /** Board liệt kê mọi khung bác sĩ hiện tại và dùng số đặt thực cho state. */
    @Test
    void boardShowsFullAndDifferentService() {
        DoctorSchedule full = slot("c", "doctor-a", 1, clock.plusHours(2), 0, 2);
        DoctorSchedule otherService = slot("d", "doctor-a", 2, clock.plusHours(3), 0, 2);
        when(schedules.findDailyBoardSlotsForDoctor(any(), any()))
                .thenReturn(List.of(origin, target, full, otherService));
        when(schedules.findDailyBoardSlotsForOtherDoctors(any(), any(), any())).thenReturn(List.of());
        when(bookings.countReservationsByScheduleIds(any())).thenReturn(List.<Object[]>of(new Object[]{"c", 2L}));
        var board = service.getRescheduleBoard("booking");
        assertEquals("b", board.suggestion().doctorScheduleId());
        assertEquals(4, board.currentDoctorSlots().size());
        assertEquals("FULL", board.currentDoctorSlots().get(2).state());
        assertFalse(board.currentDoctorSlots().get(2).selectable());
        assertTrue(board.currentDoctorSlots().get(2).extendable());
        assertFalse(board.currentDoctorSlots().get(3).selectable());
    }

    /** Status FULL cũ nhưng booking thực còn chỗ vẫn hiển thị AVAILABLE. */
    @Test
    void boardTrustsActualCountInsteadOfStoredFull() {
        target.setStatus(1);
        when(schedules.findDailyBoardSlotsForDoctor(any(), any())).thenReturn(List.of(origin, target));
        when(schedules.findDailyBoardSlotsForOtherDoctors(any(), any(), any())).thenReturn(List.of());
        when(bookings.countReservationsByScheduleIds(any())).thenReturn(List.of());
        var board = service.getRescheduleBoard("booking");
        assertEquals("AVAILABLE", board.currentDoctorSlots().get(1).state());
        assertTrue(board.currentDoctorSlots().get(1).selectable());
    }

    /** Khi bác sĩ cũ hết khung, gợi ý bác sĩ khác rồi null nếu không còn khung. */
    @Test
    void boardFallsBackToOtherDoctorThenNull() {
        DoctorSchedule other = slot("c", "doctor-b", 1, clock.plusHours(2), 0, 2);
        when(schedules.findDailyBoardSlotsForDoctor(any(), any())).thenReturn(List.of(origin));
        when(schedules.findDailyBoardSlotsForOtherDoctors(any(), any(), any()))
                .thenReturn(List.of(other), List.of());
        when(bookings.countReservationsByScheduleIds(any())).thenReturn(List.of());
        assertEquals("c", service.getRescheduleBoard("booking").suggestion().doctorScheduleId());
        assertNull(service.getRescheduleBoard("booking").suggestion());
    }

    /** Chỉ query đếm gộp khi board có slot. */
    @Test
    void emptyBoardSkipsCountQuery() {
        when(schedules.findDailyBoardSlotsForDoctor(any(), any())).thenReturn(List.of());
        when(schedules.findDailyBoardSlotsForOtherDoctors(any(), any(), any())).thenReturn(List.of());
        assertNull(service.getRescheduleBoard("booking").suggestion());
        verify(bookings, never()).countReservationsByScheduleIds(any());
    }

    /** Tạo lịch hợp lệ theo giờ local để test độc lập ngày chạy. */
    private DoctorSchedule slot(String id, String doctorId, int serviceId,
                                LocalDateTime start, int current, int max) {
        return DoctorSchedule.builder().doctorScheduleId(id)
                .doctor(Staff.builder().staffId(doctorId).fullName(doctorId).build())
                .service(DentalService.builder().serviceId(serviceId).serviceName("Khám").build())
                .workDate(start.toLocalDate()).startTime(start.toLocalTime())
                .endTime(start.plusMinutes(30).toLocalTime()).currentSlots(current)
                .maxSlots(max).status(0).confirmStatus(2).active(true).build();
    }

    /** Tạo payload chuẩn không thêm chỗ. */
    private LateRescheduleRequest request(String targetId) {
        LateRescheduleRequest request = new LateRescheduleRequest();
        request.setTargetScheduleId(targetId);
        return request;
    }

    /** Gọi command cùng một actor và key cho các ca kiểm. */
    private void execute(LateRescheduleRequest request) {
        service.lateReschedule("booking", request, "actor", "key");
    }

    /** Tạo quyết định giả để kiểm replay độc lập kho idempotency. */
    private IdempotencyService.IdempotencyDecision decision(boolean replay) {
        return new IdempotencyService.IdempotencyDecision(mock(IdempotencyRecord.class), replay);
    }

    /** Dùng hàng chờ thật với repository giả để kiểm cờ trễ vừa được sinh. */
    private ReceptionistBookingServiceImpl serviceWithRealQueue() {
        when(entries.findActiveByBookingIdWithLock(any(), any())).thenReturn(Optional.empty());
        when(counters.findByDoctorAndDateWithLock(any(), any())).thenReturn(Optional.empty());
        QueueCommandService realQueue = new QueueCommandService(counters, entries, audits,
                accounts, idempotency);
        return new ReceptionistBookingServiceImpl(bookings, histories, schedules, accounts,
                realQueue, org.mockito.Mockito.mock(com.andysmiledental.api.repository.MedicalRecordRepository.class), entries, idempotency, sse);
    }

    /** Đọc lượt chờ thực sự được tạo trong command. */
    private QueueEntry captureQueueEntry() {
        ArgumentCaptor<QueueEntry> captor = ArgumentCaptor.forClass(QueueEntry.class);
        verify(entries).save(captor.capture());
        return captor.getValue();
    }

    /** Lỗi validation không được ghi booking, lịch, queue hay history. */
    private void assertNoWrites() {
        verify(bookings, never()).saveAndFlush(any());
        verify(schedules, never()).save(any());
        verify(queue, never()).createForCheckIn(any(), any(), any());
        verify(histories, never()).save(any());
    }
}
