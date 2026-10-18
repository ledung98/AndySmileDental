package com.andysmiledental.api.service.interfaces.shared;

import com.andysmiledental.api.dto.response.patient.NotificationResponse;

import java.util.List;

public interface INotificationService {

    // Tạo notification in-app gửi đến một account cụ thể
    // notificationType: 0=BOOKING 1=SCHEDULE 2=PAYMENT 3=RATING 4=SYSTEM
    // referenceId: bookingId hoặc planId liên quan (có thể null)
    void createNotification(String accountId,
                            String title,
                            String content,
                            int notificationType,
                            String referenceId);

    // Gửi notification đến tất cả account có role ADMIN
    void notifyAllAdmins(String title,
                         String content,
                         int notificationType,
                         String referenceId);

    // Lấy danh sách tất cả notification của account, mới nhất trước
    List<NotificationResponse> getMyNotifications(String accountId);

    // Đếm số notification chưa đọc để hiển thị badge trên UI
    long countUnread(String accountId);

    // Đánh dấu một notification đã đọc, kiểm tra quyền sở hữu
    NotificationResponse markAsRead(String notificationId, String accountId);

    // Đánh dấu tất cả notification của account là đã đọc
    void markAllAsRead(String accountId);
}
