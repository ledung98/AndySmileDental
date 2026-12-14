package com.andysmiledental.api.dto.response.admin;

import lombok.Builder;
import lombok.Getter;

import java.util.List;

// Năng suất từng bác sĩ trong kỳ: số ca, thời gian khám, tỉ lệ vắng và hủy, điểm đánh giá. Không có doanh thu
@Getter
@Builder
public class AdminDoctorProductivityResponse {

    private final List<Doctor> doctors;

    @Getter
    @Builder
    public static class Doctor {
        private final String staffId;
        private final String fullName;
        private final String avatarUrl;
        // Số ca đã khám xong
        private final long completed;
        // Số ca hủy và vắng, dùng chung mẫu số với tỉ lệ vắng hủy
        private final long lost;
        // Phần trăm vắng và hủy trên số ca đã chốt, 0 khi chưa có ca nào
        private final double lostRate;
        // Phút khám trung bình, null khi chưa có ca nào đủ mốc thời gian
        private final Double avgExamMinutes;
        // Điểm đánh giá trung bình, null khi chưa có đánh giá
        private final Double averageRating;
        private final long ratingCount;
    }
}
