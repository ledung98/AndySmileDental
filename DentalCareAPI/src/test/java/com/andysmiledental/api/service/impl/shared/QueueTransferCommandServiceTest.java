package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.constant.QueueAuditEventType;
import com.andysmiledental.api.constant.QueueEntryStatus;
import com.andysmiledental.api.entity.*;
import com.andysmiledental.api.repository.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class QueueTransferCommandServiceTest {

    @Mock QueueCounterRepository counterRepository;
    @Mock QueueEntryRepository entryRepository;
    @Mock QueueAuditEventRepository auditRepository;
    @Mock AccountRepository accountRepository;
    @Mock IdempotencyService idempotencyService;

    /** Transfer đóng entry cũ, cấp số mới và chỉ ghi một audit TRANSFERRED. */
    @Test
    void transferCreatesNewWaitingEntryAndOneAudit() {
        QueueCommandService service = new QueueCommandService(counterRepository, entryRepository,
                auditRepository, accountRepository, idempotencyService);
        LocalDate date = LocalDate.of(2026, 11, 17);
        Staff oldDoctor = Staff.builder().staffId("doctor-a").build();
        Staff newDoctor = Staff.builder().staffId("doctor-b").build();
        Booking booking = Booking.builder().bookingId("booking-1")
                .doctorSchedule(DoctorSchedule.builder().doctorScheduleId("schedule-b")
                        .doctor(newDoctor).workDate(date).build()).build();
        QueueEntry oldEntry = QueueEntry.builder().queueEntryId("queue-old").booking(booking)
                .doctor(oldDoctor).queueDate(date).queueNumber(4).status(QueueEntryStatus.WAITING)
                .late(true).lateMinutes(8).walkIn(false).build();
        QueueCounter counter = QueueCounter.builder().queueCounterId("counter-b")
                .doctor(newDoctor).queueDate(date).lastNumber(9).build();
        when(counterRepository.findByDoctorAndDateWithLock("doctor-b", date))
                .thenReturn(Optional.of(counter));

        QueueEntry newEntry = service.transferCheckedInBooking(booking, oldEntry, newDoctor,
                Account.builder().accountId("actor-1").build(), "Bác sĩ bận",
                LocalDateTime.of(2026, 11, 17, 8, 30));

        assertEquals(QueueEntryStatus.TRANSFERRED, oldEntry.getStatus());
        assertNotNull(oldEntry.getLeftAt());
        assertEquals(QueueEntryStatus.WAITING, newEntry.getStatus());
        assertEquals(10, newEntry.getQueueNumber());
        assertEquals("doctor-b", newEntry.getDoctor().getStaffId());
        assertNotEquals(oldEntry.getQueueNumber(), newEntry.getQueueNumber());
        ArgumentCaptor<QueueAuditEvent> audit = ArgumentCaptor.forClass(QueueAuditEvent.class);
        verify(auditRepository, times(1)).save(audit.capture());
        assertEquals(QueueAuditEventType.TRANSFERRED, audit.getValue().getEventType());
        assertEquals("Bác sĩ bận", audit.getValue().getReason());
    }
}
