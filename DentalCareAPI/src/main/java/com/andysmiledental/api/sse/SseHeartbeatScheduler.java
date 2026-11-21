package com.andysmiledental.api.sse;

import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class SseHeartbeatScheduler {
    private final SseEmitterRegistry registry;

    // Giữ các stream hoạt động và phát hiện kết nối đã chết mỗi 20 giây.
    @Scheduled(fixedDelay = 20_000)
    public void ping() {
        registry.heartbeat();
    }
}
