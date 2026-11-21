package com.andysmiledental.api.sse;

import com.andysmiledental.api.constant.BookingStatus;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.Arrays;
import java.util.List;

@Component
@RequiredArgsConstructor
@Slf4j
public class BookingSsePublisher {
    private final ApplicationEventPublisher events;
    private final SseEmitterRegistry registry;

    // Chỉ chuyển các giá trị đơn giản vào listener sau commit, không giữ entity JPA.
    public void publish(SseEventType type, String bookingId, String newStatus, String accountId,
                        boolean receptionist, boolean admin) {
        publish(type, bookingId, newStatus, accountId, receptionist, admin, new String[0]);
    }

    // Chỉ giữ mã bác sĩ đích để listener không cần đọc entity sau commit.
    public void publish(SseEventType type, String bookingId, String newStatus, String accountId,
                        boolean receptionist, boolean admin, String... doctorStaffIds) {
        List<String> doctorKeys = Arrays.stream(doctorStaffIds)
                .filter(id -> id != null && !id.isBlank())
                .map(id -> "DOCTOR_STAFF:" + id)
                .distinct().toList();
        events.publishEvent(new PendingEvent(type.name(), bookingId, newStatus,
                accountId, receptionist, admin, doctorKeys));
    }

    // Báo hai nhóm xem danh sách lịch đến khám khi Booking hoặc lịch gắn với nó thật sự đổi.
    public void publishArrivalsChanged(String bookingId, int bookingStatus, String... doctorStaffIds) {
        if (bookingStatus < 0 || bookingStatus >= BookingStatus.values().length) return;
        publish(SseEventType.ARRIVALS_CHANGED, bookingId,
                BookingStatus.values()[bookingStatus].name(), null, true, true, doctorStaffIds);
    }

    // Sau commit mới gửi tín hiệu; lỗi SSE không thay đổi kết quả command đã lưu.
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void deliver(PendingEvent event) {
        try {
            BookingStatusChangedEvent payload = new BookingStatusChangedEvent(
                    event.type(), event.bookingId(), event.newStatus());
            List<String> keys = new java.util.ArrayList<>(event.doctorKeys());
            keys.add(event.accountId());
            if (event.receptionist()) keys.add("ROLE_RECEPTIONIST");
            if (event.admin()) keys.add("ROLE_ADMIN");
            registry.sendDistinct(payload, keys.toArray(String[]::new));
            // Các event Booking đã có cũng làm thay đổi danh sách lịch đến khám.
            if (!SseEventType.ARRIVALS_CHANGED.name().equals(event.type())) {
                BookingStatusChangedEvent arrivals = new BookingStatusChangedEvent(
                        SseEventType.ARRIVALS_CHANGED.name(), event.bookingId(), event.newStatus());
                registry.sendDistinct(arrivals, "ROLE_RECEPTIONIST", "ROLE_ADMIN");
            }
        } catch (RuntimeException error) {
            log.warn("Không thể gửi SSE cho booking {}", event.bookingId(), error);
        }
    }

    // Bản ghi nội bộ chỉ chứa khóa và trạng thái, không mang dữ liệu bệnh nhân.
    public record PendingEvent(String type, String bookingId, String newStatus, String accountId,
                               boolean receptionist, boolean admin, List<String> doctorKeys) {
    }
}
