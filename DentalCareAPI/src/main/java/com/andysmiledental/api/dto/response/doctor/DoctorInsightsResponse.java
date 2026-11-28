package com.andysmiledental.api.dto.response.doctor;

import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

// Dữ liệu bổ sung cho dashboard bác sĩ bản v2: khung giờ hôm nay, việc còn dở và chỉ số cá nhân của tháng
@Getter
@Builder
public class DoctorInsightsResponse {
    private final List<Slot> slots;
    private final List<PendingWork> pendingWork;
    // Thời gian khám trung bình (phút) của các ca hoàn thành trong tháng, null khi chưa có ca
    private final Double averageExamMinutes;
    // Điểm đánh giá trung bình trong tháng, null khi chưa có lượt đánh giá
    private final Double averageRating;
    private final long ratingCount;
    // Tỉ lệ không đến (%) trên các lịch đã chốt trong tháng, tính tới hôm nay
    private final double noShowRate;

    @Getter
    @Builder
    public static class Slot {
        private final LocalTime startTime;
        private final LocalTime endTime;
        private final int maxSlots;
        private final int currentSlots;
    }

    @Getter
    @Builder
    public static class PendingWork {
        // DRAFT_RECORD: phiếu khám chưa kết luận; DRAFT_SERVICE_ORDER: phiếu chỉ định chưa gửi; PAID_NOT_COMPLETED: đã thu nhưng chưa hoàn thành
        private final String type;
        private final String bookingId;
        private final String bookingCode;
        private final String patientName;
        private final LocalDateTime occurredAt;
    }
}
