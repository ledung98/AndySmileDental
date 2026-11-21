package com.andysmiledental.api.sse;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.Map;

@Component
@RequiredArgsConstructor
@Slf4j
public class NotificationSsePublisher {
    private final ApplicationEventPublisher events;
    private final SseEmitterRegistry registry;

    // Chỉ chuyển accountId vào listener; dữ liệu thông báo vẫn được đọc từ API.
    public void publish(String accountId) {
        if (accountId != null && !accountId.isBlank()) {
            events.publishEvent(new PendingEvent(accountId));
        }
    }

    // Chỉ báo sau commit để badge không đọc trạng thái chưa lưu hoặc đã rollback.
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void deliver(PendingEvent event) {
        try {
            registry.send(event.accountId(), Map.of("type", SseEventType.NOTIFICATIONS_CHANGED.name()));
        } catch (RuntimeException error) {
            log.warn("Không thể gửi SSE thông báo cho account {}", event.accountId(), error);
        }
    }

    // Event nội bộ không giữ entity JPA hoặc nội dung thông báo.
    public record PendingEvent(String accountId) {
    }
}
