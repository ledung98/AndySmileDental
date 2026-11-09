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
public class AdminTodaySummaryResponse {

    // Lịch đã có DoctorSchedule trong ngày, không gồm CANCELLED và NO_SHOW.
    private long totalAppointmentsToday;
    private long checkedInAppointmentsToday;
}
