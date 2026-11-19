package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.constant.IdempotencyStatus;
import com.andysmiledental.api.entity.IdempotencyRecord;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.repository.IdempotencyRecordRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class IdempotencyService {

    private static final int KEY_MAX_LENGTH = 100;
    private static final int RETENTION_DAYS = 7;

    private final IdempotencyRecordRepository idempotencyRecordRepository;

    /** Bắt đầu command hoặc trả quyết định replay khi cùng actor, command, key và payload đã thành công. */
    public IdempotencyDecision begin(String actorIdentity, String commandType,
                                     String idempotencyKey, String canonicalPayload) {
        String normalizedKey = validateAndNormalizeKey(idempotencyKey);
        String payloadHash = hashPayload(canonicalPayload);
        var existing = idempotencyRecordRepository.findCommandWithLock(
                actorIdentity, commandType, normalizedKey);

        if (existing.isPresent()) {
            IdempotencyRecord record = existing.get();
            if (!MessageDigest.isEqual(record.getPayloadHash().trim().getBytes(StandardCharsets.US_ASCII),
                    payloadHash.getBytes(StandardCharsets.US_ASCII))) {
                throw new ConflictException(
                        "IDEMPOTENCY_KEY_REUSED: Idempotency-Key đã được dùng với payload khác");
            }
            if (record.getStatus() == IdempotencyStatus.SUCCEEDED) {
                return new IdempotencyDecision(record, true);
            }
            if (record.getStatus() == IdempotencyStatus.PROCESSING) {
                throw new ConflictException(
                        "STATE_CONFLICT: Yêu cầu có cùng Idempotency-Key đang được xử lý");
            }

            record.setStatus(IdempotencyStatus.PROCESSING);
            record.setCompletedAt(null);
            record.setResponseStatus(null);
            record.setResponseBody(null);
            idempotencyRecordRepository.save(record);
            return new IdempotencyDecision(record, false);
        }

        LocalDateTime now = LocalDateTime.now();
        IdempotencyRecord record = IdempotencyRecord.builder()
                .idempotencyRecordId(UUID.randomUUID().toString())
                .idempotencyKey(normalizedKey)
                .actorIdentity(actorIdentity)
                .commandType(commandType)
                .payloadHash(payloadHash)
                .status(IdempotencyStatus.PROCESSING)
                .createdAt(now)
                .expiresAt(now.plusDays(RETENTION_DAYS))
                .build();
        idempotencyRecordRepository.save(record);
        return new IdempotencyDecision(record, false);
    }

    /** Đánh dấu command thành công và lưu định danh tài nguyên để retry trả kết quả tương đương an toàn. */
    public void succeed(IdempotencyDecision decision, String resourceType, String resourceId) {
        IdempotencyRecord record = decision.record();
        record.setStatus(IdempotencyStatus.SUCCEEDED);
        record.setResourceType(resourceType);
        record.setResourceId(resourceId);
        record.setResponseStatus(200);
        record.setCompletedAt(LocalDateTime.now());
        idempotencyRecordRepository.save(record);
    }

    /** Băm payload canonical bằng SHA-256 và trả chuỗi hexadecimal đủ 64 ký tự. */
    String hashPayload(String canonicalPayload) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(canonicalPayload.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("JVM không hỗ trợ SHA-256", exception);
        }
    }

    /** Kiểm tra header bắt buộc và giới hạn độ dài theo schema hiện tại. */
    private String validateAndNormalizeKey(String idempotencyKey) {
        if (idempotencyKey == null || idempotencyKey.isBlank()) {
            throw new BadRequestException("Thiếu header Idempotency-Key");
        }
        String normalizedKey = idempotencyKey.trim();
        if (normalizedKey.length() > KEY_MAX_LENGTH) {
            throw new BadRequestException("Idempotency-Key không được vượt quá 100 ký tự");
        }
        return normalizedKey;
    }

    public record IdempotencyDecision(IdempotencyRecord record, boolean replay) {
    }
}
