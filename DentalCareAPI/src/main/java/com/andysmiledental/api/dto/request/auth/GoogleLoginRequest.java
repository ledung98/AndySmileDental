package com.andysmiledental.api.dto.request.auth;

import lombok.Data;

@Data
public class GoogleLoginRequest {
    // id_token nhận từ Google Sign-In SDK phía FE
    private String idToken;
}
