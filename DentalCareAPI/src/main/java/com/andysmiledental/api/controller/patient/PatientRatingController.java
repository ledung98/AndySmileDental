package com.andysmiledental.api.controller.patient;

import com.andysmiledental.api.dto.request.patient.CreateRatingRequest;
import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.patient.RatingResponse;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.interfaces.patient.IRatingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/patient/ratings")
@RequiredArgsConstructor
public class PatientRatingController {

    private final IRatingService ratingService;

    // Tạo rating cho booking đã DONE — chỉ PATIENT mới được gọi
    @PostMapping
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<ApiResponse<RatingResponse>> createRating(
            @Valid @RequestBody CreateRatingRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        RatingResponse response = ratingService.createRating(request, userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Đánh giá thành công", response));
    }
}