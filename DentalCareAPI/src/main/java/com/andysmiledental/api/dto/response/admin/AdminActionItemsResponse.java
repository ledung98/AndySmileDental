package com.andysmiledental.api.dto.response.admin;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

// Các đầu việc Admin cần xử lý ngay, hiển thị ở khối "Cần xử lý"
@Getter
@Setter
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class AdminActionItemsResponse {
    private long pendingScheduleApprovals;
    private long noShowToday;
    private long overdueFollowUps;
    private long overduePendingInvoices;
}
