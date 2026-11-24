package com.andysmiledental.api.controller.public_;

import com.andysmiledental.api.dto.response.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
public class HealthController {

    // Kiểm tra Backend đang nhận HTTP sau deploy; không truy vấn DB hoặc lộ cấu hình.
    @GetMapping("/api/public/health")
    @PreAuthorize("permitAll()")
    public ResponseEntity<ApiResponse<Map<String, String>>> health() {
        return ResponseEntity.ok(ApiResponse.success("Backend sẵn sàng", Map.of("status", "ok")));
    }
}
