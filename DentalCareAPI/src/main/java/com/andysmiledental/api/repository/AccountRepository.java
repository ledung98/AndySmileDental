package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.Account;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.Lock;
import jakarta.persistence.LockModeType;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

@Repository
public interface AccountRepository extends JpaRepository<Account, String> {

    // Khóa account actor để tuần tự hóa command không có sẵn aggregate như tạo walk-in.
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT a FROM Account a WHERE a.accountId = :accountId")
    Optional<Account> findByIdWithLock(@Param("accountId") String accountId);

    // Lấy tài khoản đang bị khóa gần đây để ghép vào feed hoạt động dashboard.
    Page<Account> findByLockedTrueAndDeletedFalseOrderByUpdatedAtDesc(Pageable pageable);

    // Tìm account theo phone hoặc email (dùng cho đăng nhập)
    Optional<Account> findByPhoneNumberOrEmail(String phoneNumber, String email);

    // Tìm account kèm roles (dùng cho JWT load user)
    @Query("SELECT a FROM Account a LEFT JOIN FETCH a.roles WHERE a.accountId = :accountId")
    Optional<Account> findByIdWithRoles(@Param("accountId") String accountId);

    // Tìm account theo email (dùng cho Google login)
    Optional<Account> findByEmail(String email);

    // Kiểm tra phone đã tồn tại chưa
    boolean existsByPhoneNumber(String phoneNumber);

    // Kiểm tra email đã tồn tại chưa
    boolean existsByEmail(String email);

    // Tìm account theo staffId
    Optional<Account> findByStaff_StaffId(String staffId);

    // Đếm số tài khoản Admin còn active và chưa bị khoá (dùng để bảo vệ Admin duy nhất)
    @Query("""
        SELECT COUNT(a) FROM Account a
        JOIN a.roles r
        WHERE r.roleId = 1
        AND a.active = true
        AND a.locked = false
        AND a.deleted = false
        """)
    long countActiveAdminAccounts();

    // Lấy tất cả account có role ADMIN để gửi notification
    @Query("""
        SELECT a FROM Account a
        JOIN a.roles r
        WHERE r.roleId = 1
        AND a.active = true
        AND a.deleted = false
        """)
    java.util.List<Account> findAdminAccounts();
}

