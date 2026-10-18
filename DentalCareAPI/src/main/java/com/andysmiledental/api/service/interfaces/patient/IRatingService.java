package com.andysmiledental.api.service.interfaces.patient;

import com.andysmiledental.api.dto.request.patient.CreateRatingRequest;
import com.andysmiledental.api.dto.response.patient.RatingResponse;

public interface IRatingService {

    // Tạo rating cho booking đã DONE, kiểm tra quyền sở hữu và gửi notification nếu điểm thấp
    RatingResponse createRating(CreateRatingRequest request, String accountId);
}
