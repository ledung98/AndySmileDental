package com.andysmiledental.api.dto.response.auth;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Set;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LoginResponse {
    private String accountId;
    private String email;
    private String phoneNumber;
    private String fullName;
    private Set<String> roles;
    private String staffId;
    // true khi account Google mới tạo chưa có phone — FE redirect /complete-profile
    private boolean profileIncomplete;
}
