package com.andysmiledental.api.service.impl.receptionist;

import com.andysmiledental.api.dto.request.receptionist.EmergencyRescheduleRequest;
import com.andysmiledental.api.entity.*;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.repository.*;
import com.andysmiledental.api.service.impl.shared.IdempotencyService;
import com.andysmiledental.api.service.impl.shared.QueueCommandService;
import com.andysmiledental.api.sse.BookingSsePublisher;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** DEF-14: lễ tân dời khẩn cấp được cả ca vừa tiếp nhận (IN_PROGRESS) khi chưa có phiếu khám. */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class EmergencyRescheduleInProgressTest {

    @Mock BookingRepository bookings;
    @Mock BookingStatusHistoryRepository histories;
    @Mock DoctorScheduleRepository schedules;
    @Mock AccountRepository accounts;
    @Mock QueueCommandService queue;
    @Mock MedicalRecordRepository records;
    @Mock QueueEntryRepository entries;
    @Mock IdempotencyService idempotency;
    @Mock BookingSsePublisher sse;

    private ReceptionistBookingServiceImpl service;
    private Booking booking;
    private DoctorSchedule origin;
    private DoctorSchedule target;

    @BeforeEach
    void setUp() {
        service = new ReceptionistBookingServiceImpl(bookings, histories, schedules, accounts,
                queue, records, entries, idempotency, sse);
        // Dùng ngày mai để kết quả không phụ thuộc giờ chạy test
        LocalDate day = LocalDate.now().plusDays(1);
        origin = slot("a", day, LocalTime.of(9, 0), 1);
        target = slot("b", day, LocalTime.of(10, 0), 0);
        Patient patient = Patient.builder().patientId("p").fullName("Nguyễn Văn A").build();
        PatientProfile profile = PatientProfile.builder().patientProfileId("pp").patient(patient).build();
        booking = Booking.builder().bookingId("booking").bookingStatus(3).patientProfile(profile)
                .doctorSchedule(origin).inProgressAt(LocalDateTime.now())
                .acceptedBy(Staff.builder().staffId("doc").build()).build();
        when(bookings.findByIdWithLock("booking")).thenReturn(Optional.of(booking));
        when(schedules.findByIdWithLock("a")).thenReturn(Optional.of(origin));
        when(schedules.findByIdWithLock("b")).thenReturn(Optional.of(target));
        when(bookings.countReservationsByScheduleId("b")).thenReturn(0L);
    }

    @Test
    @DisplayName("DEF-14 ca đang khám, chưa có phiếu: dời xong về CHECKED_IN và trả lượt về hàng chờ")
    void inProgressWithoutRecordMovesBackToCheckedIn() {
        when(records.existsByBookingBookingId("booking")).thenReturn(false);

        service.emergencyReschedule("booking", request(), "rcp");

        assertEquals(2, booking.getBookingStatus());
        assertNull(booking.getInProgressAt());
        assertNull(booking.getAcceptedBy());
        assertSame(target, booking.getDoctorSchedule());
        verify(queue).returnToWaiting(eq(booking), any());
        verify(histories).save(org.mockito.ArgumentMatchers.argThat(
                h -> h.getOldStatus() == 3 && h.getNewStatus() == 2));
    }

    @Test
    @DisplayName("DEF-14 ca đang khám đã có phiếu khám: từ chối, không đổi dữ liệu")
    void inProgressWithRecordRejected() {
        when(records.existsByBookingBookingId("booking")).thenReturn(true);

        assertThrows(BadRequestException.class, () -> service.emergencyReschedule("booking", request(), "rcp"));

        assertEquals(3, booking.getBookingStatus());
        assertSame(origin, booking.getDoctorSchedule());
        verify(queue, never()).returnToWaiting(any(), any());
    }

    @Test
    @DisplayName("DEF-14 ca đã hoàn thành (4) vẫn bị từ chối")
    void doneBookingRejected() {
        booking.setBookingStatus(4);
        assertThrows(BadRequestException.class, () -> service.emergencyReschedule("booking", request(), "rcp"));
    }

    private EmergencyRescheduleRequest request() {
        EmergencyRescheduleRequest request = new EmergencyRescheduleRequest();
        request.setNewDoctorScheduleId("b");
        request.setReason("Bệnh nhân có việc gấp");
        return request;
    }

    private DoctorSchedule slot(String id, LocalDate day, LocalTime start, int current) {
        return DoctorSchedule.builder().doctorScheduleId(id)
                .doctor(Staff.builder().staffId("doc").fullName("BS").build())
                .service(DentalService.builder().serviceId(1).serviceName("Khám").build())
                .workDate(day).startTime(start).endTime(start.plusMinutes(30))
                .currentSlots(current).maxSlots(2).status(0).confirmStatus(2).active(true).build();
    }
}
