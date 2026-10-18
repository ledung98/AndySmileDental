package com.andysmiledental.api.dto.request.admin;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.List;

// Request từ chối hàng loạt lịch bác sĩ theo danh sách ID, dùng chung 1 lý do từ chối cho cả batch
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class BulkRejectScheduleRequest {

    @NotEmpty(message = "Danh sách lịch cần từ chối không được rỗng")
    private List<String> doctorScheduleIds;

    @NotBlank(message = "Lý do từ chối không được rỗng")
    private String rejectReason;
}
