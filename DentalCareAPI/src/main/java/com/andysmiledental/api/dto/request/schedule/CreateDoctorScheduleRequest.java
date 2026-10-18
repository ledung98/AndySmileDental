package com.andysmiledental.api.dto.request.schedule;

import jakarta.validation.constraints.*;
import lombok.*;
import java.time.LocalDate;
import java.time.LocalTime;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
public class CreateDoctorScheduleRequest {

    @NotNull(message = "serviceId không được để trống")
    private Integer serviceId;

    private Integer roomId;

    @NotNull(message = "workDate không được để trống")
    @FutureOrPresent(message = "workDate không được trong quá khứ")
    private LocalDate workDate;

    @NotNull(message = "startTime không được để trống")
    private LocalTime startTime;

    @NotNull(message = "endTime không được để trống")
    private LocalTime endTime;

    @NotNull(message = "maxSlots không được để trống")
    @Min(value = 1, message = "maxSlots tối thiểu là 1")
    private Integer maxSlots;
}

