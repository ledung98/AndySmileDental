package com.andysmiledental.api.dto.response.admin;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdminPatientSummaryResponse {

    // Chỉ đếm hồ sơ chưa bị xóa mềm.
    private long newPatientsThisMonth;
    private long newPatientsLastMonth;
}
