package com.andysmiledental.api.scheduler;

import com.andysmiledental.api.service.interfaces.shared.ISchedulerService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@EnableScheduling
@RequiredArgsConstructor
public class SchedulerConfig implements ApplicationRunner {

    private final ISchedulerService schedulerService;

    // Chạy một lần ngay khi server khởi động — bắt kịp các booking CONFIRMED bị bỏ sót
    // do server tắt đột ngột hoặc scheduler không chạy đúng giờ
    @Override
    public void run(ApplicationArguments args) {
        log.info("[Startup] Chạy markNoShowBookings lúc khởi động để bắt kịp booking cũ bị bỏ sót");
        try {
            schedulerService.markNoShowBookings();
        } catch (Exception e) {
            log.error("[Startup] Lỗi khi chạy markNoShowBookings lúc khởi động: {}", e.getMessage());
        }
    }

    // Chạy lúc 8 giờ sáng mỗi ngày — nhắc lịch hẹn ngày mai
    @Scheduled(cron = "0 0 8 * * *", zone = "Asia/Ho_Chi_Minh")
    public void sendAppointmentReminders() {
        log.info("[Scheduler] Bắt đầu job sendAppointmentReminders");
        schedulerService.sendAppointmentReminders();
        log.info("[Scheduler] Kết thúc job sendAppointmentReminders");
    }

    // Chạy lúc 8 giờ sáng mỗi ngày — nhắc tái khám cho bệnh nhân
    @Scheduled(cron = "0 0 8 * * *", zone = "Asia/Ho_Chi_Minh")
    public void sendTreatmentFollowUpReminders() {
        log.info("[Scheduler] Bắt đầu job sendTreatmentFollowUpReminders");
        schedulerService.sendTreatmentFollowUpReminders();
        log.info("[Scheduler] Kết thúc job sendTreatmentFollowUpReminders");
    }

    // Chạy lúc 8 giờ sáng mỗi ngày — chuyển payment_schedule quá hạn sang OVERDUE
    @Scheduled(cron = "0 0 8 * * *", zone = "Asia/Ho_Chi_Minh")
    public void markOverduePaymentSchedules() {
        log.info("[Scheduler] Bắt đầu job markOverduePaymentSchedules");
        schedulerService.markOverduePaymentSchedules();
        log.info("[Scheduler] Kết thúc job markOverduePaymentSchedules");
    }

    // Chạy lúc 23 giờ mỗi đêm — đánh NO_SHOW cho booking CONFIRMED đã qua ngày hẹn,
    // tăng noshow_count, khoá tài khoản nếu bệnh nhân bỏ hẹn từ 3 lần trở lên
    @Scheduled(cron = "0 0 23 * * *", zone = "Asia/Ho_Chi_Minh")
    public void markNoShowBookings() {
        log.info("[Scheduler] Bắt đầu job markNoShowBookings");
        schedulerService.markNoShowBookings();
        log.info("[Scheduler] Kết thúc job markNoShowBookings");
    }

}

