package com.andysmiledental.api.dto.request.schedule;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.*;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
public class CreateBatchDoctorScheduleRequest {

    @NotNull(message = "serviceId không được để trống")
    private Integer serviceId;

    private Integer roomId;

    @NotNull(message = "workDates không được để trống")
    @Size(min = 1, message = "Phải chọn ít nhất 1 ngày")
    private List<@NotNull @FutureOrPresent LocalDate> workDates;

    @NotNull(message = "slots không được để trống")
    @Size(min = 1, message = "Phải chọn ít nhất 1 khung giờ")
    @Valid
    private List<SlotInput> slots;

    @Getter @Setter
    @NoArgsConstructor @AllArgsConstructor
    public static class SlotInput {

        @NotNull(message = "startTime không được để trống")
        private LocalTime startTime;

        @NotNull(message = "endTime không được để trống")
        private LocalTime endTime;

        @NotNull(message = "maxSlots không được để trống")
        @Min(value = 1, message = "maxSlots tối thiểu là 1")
        private Integer maxSlots;
    }
}
