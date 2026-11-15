package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.constant.QueueAuditEventType;
import com.andysmiledental.api.constant.QueueEntryStatus;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.QueueAuditEvent;
import com.andysmiledental.api.entity.QueueCounter;
import com.andysmiledental.api.entity.QueueEntry;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.QueueAuditEventRepository;
import com.andysmiledental.api.repository.QueueCounterRepository;
import com.andysmiledental.api.repository.QueueEntryRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class QueueCommandService {

    private static final List<QueueEntryStatus> ACTIVE_STATUSES =
            List.of(QueueEntryStatus.WAITING, QueueEntryStatus.IN_PROGRESS);

    private final QueueCounterRepository queueCounterRepository;
    private final QueueEntryRepository queueEntryRepository;
    private final QueueAuditEventRepository queueAuditEventRepository;

    /** Cấp số Queue mới khi check-in và ghi audit trong transaction hiện tại. */
    public QueueEntry createForCheckIn(Booking booking, Account actor, LocalDateTime now) {
        if (queueEntryRepository.findActiveByBookingIdWithLock(booking.getBookingId(), ACTIVE_STATUSES).isPresent()) {
            throw new ConflictException("Booking đã có hàng đợi đang hoạt động");
        }

        Staff doctor = booking.getDoctorSchedule().getDoctor();
        LocalDate queueDate = booking.getDoctorSchedule().getWorkDate();
        QueueCounter counter = queueCounterRepository
                .findByDoctorAndDateWithLock(doctor.getStaffId(), queueDate)
                .orElseGet(() -> QueueCounter.builder()
                        .queueCounterId(UUID.randomUUID().toString())
                        .doctor(doctor)
                        .queueDate(queueDate)
                        .lastNumber(0)
                        .version(0L)
                        .createdAt(now)
                        .updatedAt(now)
                        .build());

        counter.setLastNumber(counter.getLastNumber() + 1);
        counter.setUpdatedAt(now);
        queueCounterRepository.save(counter);

        QueueEntry entry = QueueEntry.builder()
                .queueEntryId(UUID.randomUUID().toString())
                .booking(booking)
                .doctor(doctor)
                .queueDate(queueDate)
                .queueNumber(counter.getLastNumber())
                .status(QueueEntryStatus.WAITING)
                .priority(false)
                .late(false)
                .walkIn(false)
                .earlyCheckInOverride(false)
                .acceptedOutOfOrder(false)
                .enteredAt(now)
                .createdAt(now)
                .updatedAt(now)
                .build();
        queueEntryRepository.save(entry);
        saveAudit(entry, QueueAuditEventType.CHECKED_IN, actor, null, null, "WAITING", null, now);
        return entry;
    }

    /** Chuyển QueueEntry của Booking sang đang khám và ghi audit bác sĩ tiếp nhận. */
    public void markAccepted(Booking booking, Staff actor, LocalDateTime now) {
        QueueEntry entry = queueEntryRepository
                .findActiveByBookingIdWithLock(booking.getBookingId(), ACTIVE_STATUSES)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy hàng đợi đang hoạt động của booking"));
        if (entry.getStatus() != QueueEntryStatus.WAITING) {
            throw new ConflictException("Booking không còn ở trạng thái chờ tiếp nhận");
        }

        entry.setStatus(QueueEntryStatus.IN_PROGRESS);
        entry.setUpdatedAt(now);
        queueEntryRepository.save(entry);
        saveAudit(entry, QueueAuditEventType.ACCEPTED, null, actor, "WAITING", "IN_PROGRESS", null, now);
    }

    /** Đóng QueueEntry khi Booking hoàn tất mà không thu tiền. */
    public void markCompleted(Booking booking, LocalDateTime now) {
        queueEntryRepository.findActiveByBookingIdWithLock(booking.getBookingId(), ACTIVE_STATUSES)
                .ifPresent(entry -> {
                    entry.setStatus(QueueEntryStatus.COMPLETED);
                    entry.setLeftAt(now);
                    entry.setUpdatedAt(now);
                    queueEntryRepository.save(entry);
                });
    }

    /** Ghi sự kiện audit Queue với đúng một loại actor. */
    private void saveAudit(
            QueueEntry entry,
            QueueAuditEventType eventType,
            Account actorAccount,
            Staff actorStaff,
            String oldValue,
            String newValue,
            String reason,
            LocalDateTime now
    ) {
        QueueAuditEvent event = QueueAuditEvent.builder()
                .queueAuditEventId(UUID.randomUUID().toString())
                .queueEntry(entry)
                .booking(entry.getBooking())
                .eventType(eventType)
                .actorAccount(actorAccount)
                .actorStaff(actorStaff)
                .oldValue(oldValue)
                .newValue(newValue)
                .reason(reason)
                .createdAt(now)
                .build();
        queueAuditEventRepository.save(event);
    }
}
