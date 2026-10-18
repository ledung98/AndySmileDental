package com.andysmiledental.api.dto.request.admin;

import jakarta.validation.constraints.NotEmpty;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.List;

// Request duyệt hàng loạt lịch bác sĩ theo danh sách ID
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class BulkApproveScheduleRequest {

    @NotEmpty(message = "Danh sách lịch cần duyệt không được rỗng")
    private List<String> doctorScheduleIds;
}
