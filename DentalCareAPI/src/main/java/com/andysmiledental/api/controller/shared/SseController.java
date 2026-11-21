package com.andysmiledental.api.controller.shared;

import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.sse.SseEmitterRegistry;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController
@RequestMapping("/api/events")
@PreAuthorize("isAuthenticated()")
@RequiredArgsConstructor
public class SseController {
    private final SseEmitterRegistry registry;

    // Mở stream riêng của tài khoản và các nhóm role được phép nhận thông báo.
    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream(@AuthenticationPrincipal CustomUserDetails user) {
        SseEmitter emitter = new SseEmitter(0L);
        registry.register(user.getAccountId(), emitter);
        boolean receptionist = user.getAuthorities().stream().anyMatch(a -> "ROLE_RECEPTIONIST".equals(a.getAuthority()));
        boolean admin = user.getAuthorities().stream().anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
        boolean doctor = user.getAuthorities().stream().anyMatch(a -> "ROLE_DOCTOR".equals(a.getAuthority()));
        if (receptionist) registry.register("ROLE_RECEPTIONIST", emitter);
        if (admin) registry.register("ROLE_ADMIN", emitter);
        if (doctor && user.getStaffId() != null) registry.register("DOCTOR_STAFF:" + user.getStaffId(), emitter);
        registry.sendPing(emitter);
        return emitter;
    }
}
