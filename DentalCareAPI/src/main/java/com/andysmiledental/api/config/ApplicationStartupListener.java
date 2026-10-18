package com.andysmiledental.api.config;

import com.andysmiledental.api.service.interfaces.shared.ISchedulerService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class ApplicationStartupListener {

    private final ISchedulerService schedulerService;

    // Chạy markNoShowBookings ngay khi server khởi động để bù các ngày server không chạy lúc 0h.
    // Scheduler @Scheduled chỉ kích hoạt theo lịch cố định; nếu server tắt đúng lúc đó, job bị bỏ lỡ.
    // Gọi lại khi khởi động đảm bảo không có booking nào bị sót.
    @EventListener(ApplicationReadyEvent.class)
    public void onApplicationReady() {
        log.info("[Startup] Chạy markNoShowBookings để bù các ngày server không chạy lúc 0h");
        try {
            schedulerService.markNoShowBookings();
        } catch (Exception e) {
            // Không để lỗi startup listener làm server không khởi động được
            log.error("[Startup] Lỗi khi chạy markNoShowBookings lúc khởi động: {}", e.getMessage());
        }
    }
}
