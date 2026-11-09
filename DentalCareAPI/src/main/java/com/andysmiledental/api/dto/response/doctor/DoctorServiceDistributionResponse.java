package com.andysmiledental.api.dto.response.doctor;

import lombok.Builder;
import lombok.Getter;
import java.util.List;

@Getter
@Builder
public class DoctorServiceDistributionResponse {
    private final List<Item> distributions;

    @Getter
    @Builder
    public static class Item {
        private final String type;
        private final long count;
    }
}
