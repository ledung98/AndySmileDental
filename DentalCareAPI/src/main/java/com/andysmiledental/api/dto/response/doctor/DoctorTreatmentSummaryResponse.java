package com.andysmiledental.api.dto.response.doctor;

import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class DoctorTreatmentSummaryResponse {
    private final long activeTreatmentPlans;
    private final long followUpsDueWithinSevenDays;
}
