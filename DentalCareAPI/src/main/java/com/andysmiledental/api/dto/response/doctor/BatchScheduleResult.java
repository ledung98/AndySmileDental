package com.andysmiledental.api.dto.response.doctor;

import lombok.*;
import java.util.List;

// Kết quả tạo lịch hàng loạt: trả về slot tạo thành công và danh sách slot bị skip do trùng giờ
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class BatchScheduleResult {

    // Các slot đã được tạo thành công
    private List<DoctorScheduleResponse> created;

    // Các slot bị bỏ qua vì trùng với lịch đã có
    private List<SkippedSlot> skipped;

    @Getter @Setter
    @NoArgsConstructor @AllArgsConstructor
    @Builder
    public static class SkippedSlot {
        private String workDate;
        private String startTime;
        private String endTime;
        private String reason;
    }
}
