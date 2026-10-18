package com.andysmiledental.api.dto.response.admin;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.util.List;

// Kết quả duyệt hàng loạt lịch bác sĩ: số lượng thành công và danh sách ID lỗi kèm lý do
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BulkApproveResultResponse {

    private int successCount;
    private int failCount;
    private List<FailedItem> failedItems;

    @Getter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class FailedItem {
        private String doctorScheduleId;
        private String reason;
    }
}
