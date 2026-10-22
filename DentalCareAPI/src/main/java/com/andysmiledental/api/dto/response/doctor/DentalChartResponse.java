package com.andysmiledental.api.dto.response.doctor;

import lombok.Builder;
import lombok.Getter;
import lombok.Setter;

import java.util.List;

@Getter @Setter
@Builder
public class DentalChartResponse {

    private String medicalRecordId;

    /* Danh sách trạng thái từng răng đã được ghi nhận */
    private List<ToothRecordResponse> teeth;
}
