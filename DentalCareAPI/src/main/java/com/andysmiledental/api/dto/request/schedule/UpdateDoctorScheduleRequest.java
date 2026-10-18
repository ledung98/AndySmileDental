package com.andysmiledental.api.dto.request.schedule;

import jakarta.validation.constraints.*;
import lombok.*;
import java.time.LocalDate;
import java.time.LocalTime;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
public class UpdateDoctorScheduleRequest {

    private Integer serviceId;
    private Integer roomId;

    @FutureOrPresent(message = "workDate không được trong quá khứ")
    private LocalDate workDate;

    private LocalTime startTime;
    private LocalTime endTime;

    @Min(value = 1, message = "maxSlots tối thiểu là 1")
    private Integer maxSlots;
}

