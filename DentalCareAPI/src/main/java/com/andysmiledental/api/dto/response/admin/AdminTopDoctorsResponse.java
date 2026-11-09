package com.andysmiledental.api.dto.response.admin;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.Setter;
import lombok.NoArgsConstructor;
import java.math.BigDecimal;
import java.util.List;

@Getter
@Setter
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class AdminTopDoctorsResponse {
    private int month;
    private int year;
    private List<TopDoctor> doctors;

    @Getter
    @Setter
    @Builder
    @AllArgsConstructor
    @NoArgsConstructor
    public static class TopDoctor {
        private String staffId;
        private String fullName;
        private String avatarUrl;
        private long completedSessions;
        private BigDecimal contributedRevenue;
        private Double averageRating;
    }
}
