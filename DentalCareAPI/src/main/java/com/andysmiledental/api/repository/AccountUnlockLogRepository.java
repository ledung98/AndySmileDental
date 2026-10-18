package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.AccountUnlockLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface AccountUnlockLogRepository extends JpaRepository<AccountUnlockLog, String> {
    // Ghi log mở khóa — dùng save() trực tiếp, không cần query tùy chỉnh
}
