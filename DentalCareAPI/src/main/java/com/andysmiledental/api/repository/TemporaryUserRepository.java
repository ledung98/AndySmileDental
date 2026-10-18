package com.andysmiledental.api.repository;
import com.andysmiledental.api.entity.TemporaryUser;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.Optional;
@Repository
public interface TemporaryUserRepository extends JpaRepository<TemporaryUser, String> {
    // Tìm bản ghi OTP mới nhất chưa dùng theo số điện thoại
    Optional<TemporaryUser> findTopByPhoneNumberAndUsedFalseOrderByCreatedAtDesc(String phoneNumber);
    // Đếm số lần gửi OTP trong 1 giờ để kiểm tra giới hạn resend
    long countByPhoneNumberAndUsedFalseAndLastSentAtAfter(
            String phoneNumber, java.time.LocalDateTime since);
}