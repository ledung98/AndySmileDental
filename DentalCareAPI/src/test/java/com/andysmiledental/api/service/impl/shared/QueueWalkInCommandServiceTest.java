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
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class QueueWalkInCommandServiceTest {

    @Mock QueueCounterRepository counterRepository;
    @Mock QueueEntryRepository entryRepository;
    @Mock QueueAuditEventRepository auditRepository;
    @Mock AccountRepository accountRepository;
    @Mock IdempotencyService idempotencyService;

    /** Walk-in phải được cấp QueueEntry WAITING, số mới và audit CHECKED_IN. */
    @Test
    void createWalkInCreatesWaitingEntryAndAudit() {
        QueueCommandService service = new QueueCommandService(counterRepository, entryRepository,
                auditRepository, accountRepository, idempotencyService);
        LocalDate queueDate = LocalDate.of(2026, 11, 17);
        Staff doctor = Staff.builder().staffId("doctor-1").build();
        Booking booking = Booking.builder().bookingId("booking-1")
                .doctorSchedule(DoctorSchedule.builder().doctorScheduleId("schedule-1")
                        .doctor(doctor).workDate(queueDate).build()).build();
        QueueCounter counter = QueueCounter.builder().queueCounterId("counter-1")
                .doctor(doctor).queueDate(queueDate).lastNumber(4).build();
        when(entryRepository.findActiveByBookingIdWithLock(eq("booking-1"), anyList()))
                .thenReturn(Optional.empty());
        when(counterRepository.findByDoctorAndDateWithLock("doctor-1", queueDate))
                .thenReturn(Optional.of(counter));

        QueueEntry result = service.createForWalkIn(booking,
                Account.builder().accountId("actor-1").build(),
                LocalDateTime.of(2026, 11, 17, 9, 0));

        assertEquals(QueueEntryStatus.WAITING, result.getStatus());
        assertEquals(5, result.getQueueNumber());
        assertTrue(result.isWalkIn());
        ArgumentCaptor<QueueAuditEvent> audit = ArgumentCaptor.forClass(QueueAuditEvent.class);
        verify(auditRepository).save(audit.capture());
        assertEquals(QueueAuditEventType.CHECKED_IN, audit.getValue().getEventType());
    }
}
