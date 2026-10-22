package com.andysmiledental.api.dto.response.doctor;

import lombok.Builder;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

@Getter @Setter
@Builder
public class ToothRecordResponse {

    private Long id;
    private Short toothNumber;
    private String condition;
    private String notes;
    private LocalDateTime recordedAt;
}
