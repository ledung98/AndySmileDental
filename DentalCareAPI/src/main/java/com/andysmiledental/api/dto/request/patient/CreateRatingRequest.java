package com.andysmiledental.api.dto.request.patient;

import jakarta.validation.constraints.*;
import lombok.*;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
public class CreateRatingRequest {

    @NotBlank(message = "bookingId không được để trống")
    private String bookingId;

    @NotNull(message = "ratingScore không được để trống")
    @Min(value = 1, message = "Điểm tối thiểu là 1")
    @Max(value = 5, message = "Điểm tối đa là 5")
    private Integer ratingScore;

    @Size(max = 1000, message = "Nhận xét tối đa 1000 ký tự")
    private String comment;
}

