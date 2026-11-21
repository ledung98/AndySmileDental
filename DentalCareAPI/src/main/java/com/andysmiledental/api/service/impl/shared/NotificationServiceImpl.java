package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.dto.response.patient.NotificationResponse;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Notification;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.AccountRepository;
import com.andysmiledental.api.repository.NotificationRepository;
import com.andysmiledental.api.service.interfaces.shared.INotificationService;
import com.andysmiledental.api.sse.NotificationSsePublisher;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class NotificationServiceImpl implements INotificationService {

    private final NotificationRepository notificationRepository;
    private final AccountRepository accountRepository;
    private final NotificationSsePublisher notificationSsePublisher;

    // Tạo một notification in-app gửi đến account cụ thể
    // notificationType: 0=BOOKING 1=SCHEDULE 2=PAYMENT 3=RATING 4=SYSTEM
    // referenceId: bookingId hoặc planId liên quan, có thể null
    @Override
    @Transactional
    public void createNotification(String accountId,
                                   String title,
                                   String content,
                                   int notificationType,
                                   String referenceId) {
        // Tìm account nhận notification, throw nếu không tồn tại
        Account account = accountRepository.findById(accountId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản: " + accountId));

        Notification notification = Notification.builder()
                .notificationId(UUID.randomUUID().toString())
                .account(account)
                .title(title)
                .content(content)
                .notificationType(notificationType)
                .referenceId(referenceId)
                .read(false)
                .build();

        notificationRepository.save(notification);
        notificationSsePublisher.publish(accountId);
        log.info("Đã tạo notification [type={}] cho account: {}", notificationType, accountId);
    }

    // Gửi notification đến tất cả account có role ADMIN
    // Mỗi Admin nhận 1 bản ghi riêng — không dùng chung referenceId
    @Override
    @Transactional
    public void notifyAllAdmins(String title,
                                String content,
                                int notificationType,
                                String referenceId) {
        // Lấy danh sách tất cả Admin account đang active
        List<Account> admins = accountRepository.findAdminAccounts();

        if (admins.isEmpty()) {
            log.warn("Không tìm thấy Admin nào để gửi notification: title={}", title);
            return;
        }

        // Tạo notification riêng cho từng Admin
        List<Notification> notifications = admins.stream()
                .map(admin -> Notification.builder()
                        .notificationId(UUID.randomUUID().toString())
                        .account(admin)
                        .title(title)
                        .content(content)
                        .notificationType(notificationType)
                        .referenceId(referenceId)
                        .read(false)
                        .build())
                .toList();

        notificationRepository.saveAll(notifications);
        admins.forEach(admin -> notificationSsePublisher.publish(admin.getAccountId()));
        log.info("Đã gửi notification [type={}] đến {} admin", notificationType, admins.size());
    }

    // Lấy toàn bộ notification của account, sắp xếp mới nhất trước
    @Override
    public List<NotificationResponse> getMyNotifications(String accountId) {
        return notificationRepository
                .findByAccount_AccountIdOrderByCreatedAtDesc(accountId)
                .stream()
                .map(NotificationResponse::from)
                .toList();
    }

    // Đếm số notification chưa đọc để hiển thị badge trên UI
    @Override
    public long countUnread(String accountId) {
        return notificationRepository.countByAccount_AccountIdAndReadFalse(accountId);
    }

    // Đánh dấu một notification đã đọc, kiểm tra notification thuộc về account đang đăng nhập
    @Override
    @Transactional
    public NotificationResponse markAsRead(String notificationId, String accountId) {
        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy notification"));

        // Kiểm tra quyền sở hữu: chỉ chủ sở hữu mới được đánh dấu đã đọc
        // Trả NotFoundException thay vì AccessDeniedException để tránh lộ thông tin tồn tại của notification
        if (!notification.getAccount().getAccountId().equals(accountId)) {
            throw new NotFoundException("Không tìm thấy notification");
        }

        // Chỉ cập nhật nếu chưa đọc, tránh ghi DB thừa
        if (!notification.isRead()) {
            notification.setRead(true);
            notification.setReadAt(LocalDateTime.now());
            notificationRepository.save(notification);
            notificationSsePublisher.publish(accountId);
        }

        return NotificationResponse.from(notification);
    }

    // Đánh dấu toàn bộ notification chưa đọc của account là đã đọc
    @Override
    @Transactional
    public void markAllAsRead(String accountId) {
        List<Notification> unread = notificationRepository
                .findByAccount_AccountIdOrderByCreatedAtDesc(accountId)
                .stream()
                .filter(n -> !n.isRead())
                .toList();

        LocalDateTime now = LocalDateTime.now();
        unread.forEach(n -> {
            n.setRead(true);
            n.setReadAt(now);
        });

        if (!unread.isEmpty()) {
            notificationRepository.saveAll(unread);
            notificationSsePublisher.publish(accountId);
        }
    }
}

