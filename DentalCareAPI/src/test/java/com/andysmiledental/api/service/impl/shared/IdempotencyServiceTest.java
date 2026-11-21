package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.constant.IdempotencyStatus;
import com.andysmiledental.api.entity.IdempotencyRecord;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.repository.IdempotencyRecordRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import java.lang.reflect.Proxy;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class IdempotencyServiceTest {

    private IdempotencyRecordRepository repository;
    private IdempotencyService service;
    private final List<IdempotencyRecord> records = new ArrayList<>();
    private int saveCount;

    @BeforeEach
    void setUp() {
        records.clear();
        saveCount = 0;
        repository = (IdempotencyRecordRepository) Proxy.newProxyInstance(
                IdempotencyRecordRepository.class.getClassLoader(),
                new Class<?>[]{IdempotencyRecordRepository.class},
                (proxy, method, args) -> {
                    if (method.getName().equals("findCommandWithLock")) {
                        return records.stream().filter(record ->
                                record.getActorIdentity().equals(args[0])
                                        && record.getCommandType().equals(args[1])
                                        && record.getIdempotencyKey().equals(args[2])).findFirst();
                    }
                    if (method.getName().equals("save")) {
                        saveCount++;
                        IdempotencyRecord record = (IdempotencyRecord) args[0];
                        if (!records.contains(record)) records.add(record);
                        return record;
                    }
                    throw new UnsupportedOperationException(method.getName());
                });
        service = new IdempotencyService(repository);
    }

    /** Cùng key và payload check-in đã thành công phải replay, không tạo record mới. */
    @Test
    void checkInSameKeyAndPayloadReturnsReplay() {
        IdempotencyRecord record = record("actor-1", "CHECK_IN", "key-1", "bookingId=b-1",
                IdempotencyStatus.SUCCEEDED);
        records.add(record);

        var decision = service.begin("actor-1", "CHECK_IN", "key-1", "bookingId=b-1");

        assertTrue(decision.replay());
        assertEquals(0, saveCount);
    }

    /** Cùng key check-in nhưng booking khác phải bị từ chối rõ ràng. */
    @Test
    void checkInSameKeyAndDifferentPayloadIsRejected() {
        IdempotencyRecord record = record("actor-1", "CHECK_IN", "key-1", "bookingId=b-1",
                IdempotencyStatus.SUCCEEDED);
        records.add(record);

        ConflictException exception = assertThrows(ConflictException.class,
                () -> service.begin("actor-1", "CHECK_IN", "key-1", "bookingId=b-2"));

        assertTrue(exception.getMessage().startsWith("IDEMPOTENCY_KEY_REUSED"));
    }

    /** Cùng key và payload doctor accept đã thành công phải replay. */
    @Test
    void doctorAcceptSameKeyAndPayloadReturnsReplay() {
        IdempotencyRecord record = record("doctor-1", "DOCTOR_ACCEPT", "key-2", "bookingId=b-1",
                IdempotencyStatus.SUCCEEDED);
        records.add(record);

        var decision = service.begin("doctor-1", "DOCTOR_ACCEPT", "key-2", "bookingId=b-1");

        assertTrue(decision.replay());
    }

    /** Cùng key doctor accept nhưng booking khác phải bị từ chối. */
    @Test
    void doctorAcceptSameKeyAndDifferentPayloadIsRejected() {
        IdempotencyRecord record = record("doctor-1", "DOCTOR_ACCEPT", "key-2", "bookingId=b-1",
                IdempotencyStatus.SUCCEEDED);
        records.add(record);

        assertThrows(ConflictException.class,
                () -> service.begin("doctor-1", "DOCTOR_ACCEPT", "key-2", "bookingId=b-2"));
    }

    /** Hai actor dùng cùng key phải tạo hai phạm vi xử lý độc lập. */
    @Test
    void sameKeyForDifferentActorsIsIndependent() {
        var first = service.begin("actor-1", "CHECK_IN", "shared-key", "bookingId=b-1");
        var second = service.begin("actor-2", "CHECK_IN", "shared-key", "bookingId=b-1");

        assertFalse(first.replay());
        assertFalse(second.replay());
        assertNotEquals(first.record().getActorIdentity(), second.record().getActorIdentity());
        assertEquals(2, saveCount);
    }

    /** Record FAILED cùng payload được đưa lại PROCESSING để retry hợp lệ. */
    @Test
    void failedCommandCanRetryWithSamePayload() {
        IdempotencyRecord record = record("actor-1", "CHECK_IN", "key-1", "bookingId=b-1",
                IdempotencyStatus.FAILED);
        records.add(record);

        var decision = service.begin("actor-1", "CHECK_IN", "key-1", "bookingId=b-1");

        assertFalse(decision.replay());
        assertEquals(IdempotencyStatus.PROCESSING, record.getStatus());
        assertEquals(1, saveCount);
    }

    /** Record đang xử lý không được chạy command trùng. */
    @Test
    void processingCommandIsRejected() {
        IdempotencyRecord record = record("actor-1", "CHECK_IN", "key-1", "bookingId=b-1",
                IdempotencyStatus.PROCESSING);
        records.add(record);

        ConflictException exception = assertThrows(ConflictException.class,
                () -> service.begin("actor-1", "CHECK_IN", "key-1", "bookingId=b-1"));

        assertTrue(exception.getMessage().startsWith("STATE_CONFLICT"));
    }

    /** Tạo record test có hash giống mapping CHAR(64), kể cả padding khoảng trắng khi đọc từ PostgreSQL. */
    private IdempotencyRecord record(String actor, String command, String key,
                                     String payload, IdempotencyStatus status) {
        return IdempotencyRecord.builder()
                .idempotencyRecordId("record-1")
                .actorIdentity(actor)
                .commandType(command)
                .idempotencyKey(key)
                .payloadHash(service.hashPayload(payload) + " ")
                .status(status)
                .createdAt(LocalDateTime.now())
                .expiresAt(LocalDateTime.now().plusDays(7))
                .build();
    }
}
