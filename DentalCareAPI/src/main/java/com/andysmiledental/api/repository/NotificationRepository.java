package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.Notification;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface NotificationRepository extends JpaRepository<Notification, String> {
    // Lấy danh sách notification của account, sắp xếp mới nhất trước
    java.util.List<Notification> findByAccount_AccountIdOrderByCreatedAtDesc(String accountId);

    // Đếm số notification chưa đọc của account
    long countByAccount_AccountIdAndReadFalse(String accountId);
}

