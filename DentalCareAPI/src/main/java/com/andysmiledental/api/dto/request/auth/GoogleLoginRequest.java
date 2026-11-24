package com.andysmiledental.api.dto.request.auth;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class GoogleLoginRequest {
    // ID token (credential) nhận từ component GoogleLogin phía FE, không phải access_token
    @NotBlank(message = "Thiếu Google ID token")
    private String idToken;
}
