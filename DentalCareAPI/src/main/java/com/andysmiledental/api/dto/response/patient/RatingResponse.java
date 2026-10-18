package com.andysmiledental.api.dto.response.patient;

import com.andysmiledental.api.entity.Rating;
import lombok.*;

import java.time.LocalDateTime;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class RatingResponse {

    private String ratingId;
    private String bookingId;
    private String bookingCode;
    private String doctorStaffId;
    private String doctorFullName;
    private String patientProfileId;
    private Integer ratingScore;
    private String comment;
    private LocalDateTime createdAt;

    // Chuyển đổi từ entity Rating sang DTO response
    public static RatingResponse from(Rating rating) {
        return RatingResponse.builder()
                .ratingId(rating.getRatingId())
                .bookingId(rating.getBooking().getBookingId())
                .bookingCode(rating.getBooking().getBookingCode())
                .doctorStaffId(rating.getDoctor().getStaffId())
                .doctorFullName(rating.getDoctor().getFullName())
                .patientProfileId(rating.getPatientProfile().getPatientProfileId())
                .ratingScore(rating.getRatingScore())
                .comment(rating.getComment())
                .createdAt(rating.getCreatedAt())
                .build();
    }
}

