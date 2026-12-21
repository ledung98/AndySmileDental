package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.constant.QueueAuditEventType;
import com.andysmiledental.api.constant.QueueEntryStatus;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.QueueAuditEvent;
import com.andysmiledental.api.entity.QueueCounter;
import com.andysmiledental.api.entity.QueueEntry;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.dto.request.queue.UpdateQueuePriorityRequest;
import com.andysmiledental.api.dto.response.queue.QueuePriorityResponse;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.QueueAuditEventRepository;
import com.andysmiledental.api.repository.QueueCounterRepository;
import com.andysmiledental.api.repository.QueueEntryRepository;
import com.andysmiledental.api.repository.AccountRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class QueueCommandService {

    private static final List<QueueEntryStatus> ACTIVE_STATUSES =
            List.of(QueueEntryStatus.WAITING, QueueEntryStatus.IN_PROGRESS);

    // BDL-07: ngưỡng phút trễ, vượt ngưỡng này mới gắn cờ LATE
    public static final int LATE_THRESHOLD_MINUTES = 10;

    private final QueueCounterRepository queueCounterRepository;
    private final QueueEntryRepository queueEntryRepository;
    private final QueueAuditEventRepository queueAuditEventRepository;
    private final AccountRepository accountRepository;
    private final IdempotencyService idempotencyService;

    /** Đặt hoặc gỡ ưu tiên cho QueueEntry đang chờ, có idempotency và audit đầy đủ. */
    @Transactional
    public QueuePriorityResponse updatePriority(String queueEntryId,
                                                UpdateQueuePriorityRequest request,
                                                String actorAccountId,
                                                String idempotencyKey) {
        QueueEntry entry = queueEntryRepository.findByIdWithLock(queueEntryId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy QueueEntry"));
        String reason = request.getReason().trim();
        String canonicalPayload = "queueEntryId=" + queueEntryId
                + "&priority=" + request.getPriority()
                + "&reason=" + reason;
        var idempotency = idempotencyService.begin(
                actorAccountId, "QUEUE_PRIORITY", idempotencyKey, canonicalPayload);
        if (idempotency.replay()) {
            return toPriorityResponse(entry);
        }

        if (entry.getStatus() != QueueEntryStatus.WAITING) {
            throw new ConflictException("Chỉ có thể thay đổi ưu tiên khi bệnh nhân đang chờ");
        }
        boolean newPriority = request.getPriority();
        if (entry.isPriority() == newPriority) {
            throw new ConflictException(newPriority
                    ? "Bệnh nhân đã được đánh dấu ưu tiên"
                    : "Bệnh nhân hiện không có ưu tiên");
        }

        Account actor = accountRepository.findById(actorAccountId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản thực hiện"));
        LocalDateTime now = LocalDateTime.now();
        String oldValue = Boolean.toString(entry.isPriority());
        entry.setPriority(newPriority);
        entry.setPriorityReason(newPriority ? reason : null);
        entry.setUpdatedAt(now);
        queueEntryRepository.save(entry);
        saveAudit(entry,
                newPriority ? QueueAuditEventType.PRIORITY_SET : QueueAuditEventType.PRIORITY_REMOVED,
                actor, null, oldValue, Boolean.toString(newPriority), reason, now);
        idempotencyService.succeed(idempotency, "QUEUE_ENTRY", queueEntryId);
        return toPriorityResponse(entry);
    }

    /** Cấp số Queue mới khi check-in và ghi audit trong transaction hiện tại. */
    public QueueEntry createForCheckIn(Booking booking, Account actor, LocalDateTime now) {
        return createQueueEntry(booking, actor, now, false);
    }

    /** Cấp số Queue mới cho booking walk-in và đánh dấu nguồn tiếp nhận trực tiếp. */
    public QueueEntry createForWalkIn(Booking booking, Account actor, LocalDateTime now) {
        return createQueueEntry(booking, actor, now, true);
    }

    /** Tạo QueueEntry dùng chung cho check-in lịch hẹn và walk-in. */
    private QueueEntry createQueueEntry(Booking booking, Account actor,
                                        LocalDateTime now, boolean walkIn) {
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
                        .createdAt(now)
                        .updatedAt(now)
                        .build());

        counter.setLastNumber(counter.getLastNumber() + 1);
        counter.setUpdatedAt(now);
        queueCounterRepository.save(counter);

        // BDL-07: chỉ booking có hẹn mới tính trễ; walk-in luôn đúng giờ
        int lateMinutes = walkIn ? 0 : computeLateMinutes(
                LocalDateTime.of(queueDate, booking.getDoctorSchedule().getStartTime()), now);

        QueueEntry entry = QueueEntry.builder()
                .queueEntryId(UUID.randomUUID().toString())
                .booking(booking)
                .doctor(doctor)
                .queueDate(queueDate)
                .queueNumber(counter.getLastNumber())
                .status(QueueEntryStatus.WAITING)
                .priority(false)
                .late(isLate(lateMinutes))
                .lateMinutes(lateMinutes)
                .walkIn(walkIn)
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

    /**
     * Số phút đến trễ so với giờ bắt đầu slot (ngày làm việc + startTime của DoctorSchedule).
     * Đến sớm hoặc đúng giờ trả 0. Lấy phần phút nguyên, nên trễ 10 phút 59 giây vẫn tính 10 phút.
     * Cả hai mốc là giờ địa phương của server (LocalDateTime), cùng quy ước với enteredAt;
     * server chạy múi Asia/Ho_Chi_Minh cho tới khi TASK-C12 đưa Clock bean vào.
     */
    static int computeLateMinutes(LocalDateTime appointmentStart, LocalDateTime checkInAt) {
        long minutes = Duration.between(appointmentStart, checkInAt).toMinutes();
        return (int) Math.max(0, minutes);
    }

    /**
     * BDL-07: trễ không quá 10 phút không gắn cờ LATE. Người này vẫn đứng cuối nhóm cùng khung giờ
     * vì comparator sắp theo thời gian vào hàng (enteredAt) sau giờ hẹn. Trễ hơn 10 phút mới có cờ LATE;
     * comparator xếp người này theo giờ thực tế vào hàng, nên đứng sau người đúng giờ của khung đang
     * phục vụ và trước người của các khung sau.
     */
    static boolean isLate(int lateMinutes) {
        return lateMinutes > LATE_THRESHOLD_MINUTES;
    }

    /**
     * BR-007: sau khi lễ tân dời lịch khẩn cấp, tính lại phút trễ của lượt đang chờ theo giờ bắt đầu
     * slot mới (mốc vẫn là giờ check-in). Chuyển sang khung sau thì thường hết trễ và xếp như người
     * đúng giờ của khung đó. Walk-in giữ nguyên 0.
     */
    public void recomputeLateness(Booking booking, LocalDateTime now) {
        queueEntryRepository.findActiveByBookingIdWithLock(booking.getBookingId(), ACTIVE_STATUSES)
                .filter(entry -> !entry.isWalkIn())
                .ifPresent(entry -> {
                    LocalDateTime arrivedAt = booking.getCheckedInAt() != null
                            ? booking.getCheckedInAt() : entry.getEnteredAt();
                    int lateMinutes = computeLateMinutes(LocalDateTime.of(
                            booking.getDoctorSchedule().getWorkDate(),
                            booking.getDoctorSchedule().getStartTime()), arrivedAt);
                    entry.setLateMinutes(lateMinutes);
                    entry.setLate(isLate(lateMinutes));
                    entry.setUpdatedAt(now);
                    queueEntryRepository.save(entry);
                });
    }

    /** Chuyển QueueEntry của Booking sang đang khám và ghi audit bác sĩ tiếp nhận. */
    public void markAccepted(Booking booking, Staff actor, LocalDateTime now,
                             boolean outOfOrder, String reason) {
        QueueEntry entry = queueEntryRepository
                .findActiveByBookingIdWithLock(booking.getBookingId(), ACTIVE_STATUSES)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy hàng đợi đang hoạt động của booking"));
        if (entry.getStatus() != QueueEntryStatus.WAITING) {
            throw new ConflictException("Booking không còn ở trạng thái chờ tiếp nhận");
        }

        entry.setStatus(QueueEntryStatus.IN_PROGRESS);
        entry.setUpdatedAt(now);
        if (outOfOrder) {
            // Ràng buộc ck_queue_entry_coordination_reason: cờ sai thứ tự luôn đi kèm lý do không rỗng.
            entry.setAcceptedOutOfOrder(true);
            entry.setCoordinationReason(reason);
        }
        queueEntryRepository.save(entry);
        saveAudit(entry, outOfOrder ? QueueAuditEventType.ACCEPTED_OUT_OF_ORDER : QueueAuditEventType.ACCEPTED,
                null, actor, "WAITING", "IN_PROGRESS", outOfOrder ? reason : null, now);
    }

    /** Đưa lượt đang khám trở lại hàng chờ khi lễ tân dời lịch khẩn cấp trước khi có phiếu khám. */
    public void returnToWaiting(Booking booking, LocalDateTime now) {
        QueueEntry entry = queueEntryRepository
                .findActiveByBookingIdWithLock(booking.getBookingId(), ACTIVE_STATUSES)
                .orElseThrow(() -> new ConflictException("Không tìm thấy hàng đợi đang hoạt động của booking"));
        if (entry.getStatus() == QueueEntryStatus.IN_PROGRESS) {
            entry.setStatus(QueueEntryStatus.WAITING);
            entry.setAcceptedOutOfOrder(false);
            entry.setCoordinationReason(null);
            entry.setUpdatedAt(now);
            queueEntryRepository.save(entry);
        }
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

    /** Tạm rời hàng đợi bác sĩ khi bệnh nhân đi thu tiền trước thủ thuật. */
    public void pauseForPayment(Booking booking, LocalDateTime now) {
        QueueEntry entry = queueEntryRepository
                .findActiveByBookingIdWithLock(booking.getBookingId(), ACTIVE_STATUSES)
                .orElseThrow(() -> new ConflictException("Không tìm thấy ca đang khám để chuyển sang quầy"));
        if (entry.getStatus() != QueueEntryStatus.IN_PROGRESS) {
            throw new ConflictException("Ca chưa được bác sĩ tiếp nhận");
        }
        entry.setStatus(QueueEntryStatus.WAITING_PAYMENT);
        entry.setLeftAt(now);
        entry.setUpdatedAt(now);
        queueEntryRepository.save(entry);
    }

    /** Đưa đúng lượt cũ trở lại bác sĩ sau khi quầy xác nhận thu tiền. */
    public void resumeAfterPayment(Booking booking, LocalDateTime now) {
        queueEntryRepository.findFirstByBooking_BookingIdAndStatusInOrderByEnteredAtDesc(
                        booking.getBookingId(), List.of(QueueEntryStatus.WAITING_PAYMENT,
                                QueueEntryStatus.COMPLETED))
                .ifPresent(entry -> {
                    entry.setStatus(QueueEntryStatus.IN_PROGRESS);
                    entry.setLeftAt(null);
                    entry.setUpdatedAt(now);
                    queueEntryRepository.save(entry);
                });
    }

    /** Đóng QueueEntry khi bệnh nhân rời phòng khám sau check-in và ghi audit điều phối. */
    public void markCancelledAfterCheckIn(Booking booking, Account actor, String reason,
                                          LocalDateTime now) {
        QueueEntry entry = queueEntryRepository
                .findActiveByBookingIdWithLock(booking.getBookingId(), ACTIVE_STATUSES)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy hàng đợi đang hoạt động của booking"));
        if (entry.getStatus() != QueueEntryStatus.WAITING) {
            throw new ConflictException("Bệnh nhân không còn ở trạng thái chờ");
        }
        entry.setStatus(QueueEntryStatus.CANCELLED);
        entry.setLeftAt(now);
        entry.setUpdatedAt(now);
        queueEntryRepository.save(entry);
        saveAudit(entry, QueueAuditEventType.CANCELLED_AFTER_CHECK_IN, actor, null,
                "WAITING", "CANCELLED", reason, now);
    }

    /** Đóng QueueEntry cũ và cấp QueueEntry mới khi chuyển bác sĩ cho booking đã check-in. */
    public QueueEntry transferCheckedInBooking(Booking booking, QueueEntry oldEntry,
                                               Staff targetDoctor, Account actor,
                                               String reason, LocalDateTime now) {
        if (oldEntry.getStatus() != QueueEntryStatus.WAITING) {
            throw new ConflictException("Chỉ có thể chuyển bác sĩ khi bệnh nhân còn đang chờ");
        }

        oldEntry.setStatus(QueueEntryStatus.TRANSFERRED);
        oldEntry.setLeftAt(now);
        oldEntry.setUpdatedAt(now);
        // Flush trạng thái đóng trước khi insert entry mới để thỏa partial unique active booking.
        queueEntryRepository.saveAndFlush(oldEntry);

        LocalDate queueDate = booking.getDoctorSchedule().getWorkDate();
        QueueCounter counter = queueCounterRepository
                .findByDoctorAndDateWithLock(targetDoctor.getStaffId(), queueDate)
                .orElseGet(() -> QueueCounter.builder()
                        .queueCounterId(UUID.randomUUID().toString())
                        .doctor(targetDoctor)
                        .queueDate(queueDate)
                        .lastNumber(0)
                        .createdAt(now)
                        .updatedAt(now)
                        .build());
        counter.setLastNumber(counter.getLastNumber() + 1);
        counter.setUpdatedAt(now);
        queueCounterRepository.save(counter);

        QueueEntry newEntry = QueueEntry.builder()
                .queueEntryId(UUID.randomUUID().toString())
                .booking(booking)
                .doctor(targetDoctor)
                .queueDate(queueDate)
                .queueNumber(counter.getLastNumber())
                .status(QueueEntryStatus.WAITING)
                .priority(false)
                .late(oldEntry.isLate())
                .lateMinutes(oldEntry.getLateMinutes())
                .walkIn(oldEntry.isWalkIn())
                .earlyCheckInOverride(oldEntry.isEarlyCheckInOverride())
                .earlyCheckInReason(oldEntry.getEarlyCheckInReason())
                .acceptedOutOfOrder(false)
                .enteredAt(now)
                .createdAt(now)
                .updatedAt(now)
                .build();
        queueEntryRepository.save(newEntry);
        saveAudit(oldEntry, QueueAuditEventType.TRANSFERRED, actor, null,
                oldEntry.getDoctor().getStaffId() + ":" + oldEntry.getQueueNumber(),
                targetDoctor.getStaffId() + ":" + newEntry.getQueueNumber(), reason, now);
        return newEntry;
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

    /** Chuyển kết quả command priority sang response tối thiểu cho Frontend refetch Queue. */
    private QueuePriorityResponse toPriorityResponse(QueueEntry entry) {
        return QueuePriorityResponse.builder()
                .queueEntryId(entry.getQueueEntryId())
                .queueNumber(entry.getQueueNumber())
                .priority(entry.isPriority())
                .priorityReason(entry.getPriorityReason())
                .build();
    }
}
