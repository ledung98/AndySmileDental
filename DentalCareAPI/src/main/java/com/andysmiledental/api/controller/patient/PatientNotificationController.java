package com.andysmiledental.api.controller.patient;

import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.patient.NotificationResponse;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.interfaces.shared.INotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/patient/notifications")
@RequiredArgsConstructor
@PreAuthorize("hasRole('PATIENT')")
public class PatientNotificationController {

    private final INotificationService notificationService;

    // Lấy danh sách tất cả notification của bệnh nhân đang đăng nhập
    @GetMapping
    public ResponseEntity<ApiResponse<List<NotificationResponse>>> getMyNotifications(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        List<NotificationResponse> data = notificationService.getMyNotifications(userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Thành công", data));
    }

    // Lấy số lượng notification chưa đọc để hiển thị badge
    @GetMapping("/unread-count")
    public ResponseEntity<ApiResponse<Long>> countUnread(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        long count = notificationService.countUnread(userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Thành công", count));
    }

    // Đánh dấu một notification cụ thể là đã đọc
    @PatchMapping("/{notificationId}/read")
    public ResponseEntity<ApiResponse<NotificationResponse>> markAsRead(
            @PathVariable String notificationId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        NotificationResponse response = notificationService.markAsRead(notificationId, userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Thành công", response));
    }

    // Đánh dấu tất cả notification của bệnh nhân là đã đọc
    @PatchMapping("/read-all")
    public ResponseEntity<ApiResponse<Void>> markAllAsRead(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        notificationService.markAllAsRead(userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Đánh dấu tất cả đã đọc thành công"));
    }
}

