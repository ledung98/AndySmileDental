package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.constant.IdempotencyStatus;
import com.andysmiledental.api.constant.QueueAuditEventType;
import com.andysmiledental.api.constant.QueueEntryStatus;
import com.andysmiledental.api.dto.request.queue.UpdateQueuePriorityRequest;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.IdempotencyRecord;
import com.andysmiledental.api.entity.QueueAuditEvent;
import com.andysmiledental.api.entity.QueueEntry;
import com.andysmiledental.api.repository.AccountRepository;
import com.andysmiledental.api.repository.IdempotencyRecordRepository;
import com.andysmiledental.api.repository.QueueAuditEventRepository;
import com.andysmiledental.api.repository.QueueEntryRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Proxy;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;

class QueuePriorityServiceTest {

    private QueueCommandService service;
    private QueueEntry entry;
    private final List<QueueAuditEvent> audits = new ArrayList<>();
    private final List<IdempotencyRecord> idempotencyRecords = new ArrayList<>();

    @BeforeEach
    void setUp() {
        audits.clear();
        idempotencyRecords.clear();
        entry = QueueEntry.builder()
                .queueEntryId("queue-1")
                .queueNumber(9)
                .status(QueueEntryStatus.WAITING)
                .priority(false)
                .createdAt(LocalDateTime.now())
                .updatedAt(LocalDateTime.now())
                .build();
        Account actor = Account.builder().accountId("actor-1").build();

        QueueEntryRepository queueEntryRepository = proxy(QueueEntryRepository.class, (method, args) -> {
            if (method.equals("findByIdWithLock")) return Optional.of(entry);
            if (method.equals("save")) return args[0];
            throw new UnsupportedOperationException(method);
        });
        QueueAuditEventRepository auditRepository = proxy(QueueAuditEventRepository.class, (method, args) -> {
            if (method.equals("save")) {
                audits.add((QueueAuditEvent) args[0]);
                return args[0];
            }
            throw new UnsupportedOperationException(method);
        });
        AccountRepository accountRepository = proxy(AccountRepository.class, (method, args) -> {
            if (method.equals("findById")) return Optional.of(actor);
            throw new UnsupportedOperationException(method);
        });
        IdempotencyRecordRepository idempotencyRepository = proxy(IdempotencyRecordRepository.class, (method, args) -> {
            if (method.equals("findCommandWithLock")) {
                return idempotencyRecords.stream().filter(record ->
                        record.getActorIdentity().equals(args[0])
                                && record.getCommandType().equals(args[1])
                                && record.getIdempotencyKey().equals(args[2])).findFirst();
            }
            if (method.equals("save")) {
                IdempotencyRecord record = (IdempotencyRecord) args[0];
                if (!idempotencyRecords.contains(record)) idempotencyRecords.add(record);
                return record;
            }
            throw new UnsupportedOperationException(method);
        });

        service = new QueueCommandService(
                null,
                queueEntryRepository,
                auditRepository,
                accountRepository,
                new IdempotencyService(idempotencyRepository));
    }

    /** Đặt ưu tiên, replay cùng key và gỡ ưu tiên phải giữ số Queue và chỉ ghi hai audit. */
    @Test
    void setReplayAndRemovePriorityAreIdempotent() {
        UpdateQueuePriorityRequest setRequest = request(true, "Người cao tuổi");
        var setResult = service.updatePriority("queue-1", setRequest, "actor-1", "set-key");
        var replayResult = service.updatePriority("queue-1", setRequest, "actor-1", "set-key");
        UpdateQueuePriorityRequest removeRequest = request(false, "Đã điều phối xong");
        var removeResult = service.updatePriority("queue-1", removeRequest, "actor-1", "remove-key");

        assertTrue(setResult.isPriority());
        assertTrue(replayResult.isPriority());
        assertFalse(removeResult.isPriority());
        assertEquals(9, setResult.getQueueNumber());
        assertEquals(9, removeResult.getQueueNumber());
        assertEquals(2, audits.size());
        assertEquals(QueueAuditEventType.PRIORITY_SET, audits.get(0).getEventType());
        assertEquals("Người cao tuổi", audits.get(0).getReason());
        assertEquals(QueueAuditEventType.PRIORITY_REMOVED, audits.get(1).getEventType());
        assertEquals("Đã điều phối xong", audits.get(1).getReason());
        assertEquals(2, idempotencyRecords.size());
        assertTrue(idempotencyRecords.stream()
                .allMatch(record -> record.getStatus() == IdempotencyStatus.SUCCEEDED));
    }

    /** Tạo request priority dùng chung cho các nhánh test. */
    private UpdateQueuePriorityRequest request(boolean priority, String reason) {
        UpdateQueuePriorityRequest request = new UpdateQueuePriorityRequest();
        request.setPriority(priority);
        request.setReason(reason);
        return request;
    }

    /** Tạo proxy repository nhỏ gọn để test service mà không cần database hoặc Mockito agent. */
    @SuppressWarnings("unchecked")
    private <T> T proxy(Class<T> type, RepositoryInvocation invocation) {
        return (T) Proxy.newProxyInstance(type.getClassLoader(), new Class<?>[]{type},
                (proxy, method, args) -> invocation.invoke(method.getName(), args));
    }

    @FunctionalInterface
    private interface RepositoryInvocation {
        Object invoke(String method, Object[] args);
    }
}
