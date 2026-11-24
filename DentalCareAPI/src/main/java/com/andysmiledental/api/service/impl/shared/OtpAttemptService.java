package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.entity.TemporaryUser;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class OtpAttemptService {

    // Số lần nhập sai OTP tối đa cho một phiên đăng ký
    public static final int MAX_OTP_ATTEMPTS = 3;

    private final EntityManager entityManager;

    // Ghi nhận một lần nhập sai OTP và trả về tổng số lần sai sau khi tăng.
    // Chạy trong transaction riêng để lần đếm được commit ngay; nếu chạy chung transaction
    // với verifyOtp thì exception ném ra sau đó sẽ rollback luôn lần đếm.
    // Khóa dòng khi tăng để hai request sai đồng thời không ghi đè số đếm của nhau.
    // Khi đạt ngưỡng, OTP bị vô hiệu bằng cách cho hết hạn ngay, người dùng phải yêu cầu mã mới.
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public int recordFailure(String temporaryUserId) {
        TemporaryUser tempUser = entityManager.find(TemporaryUser.class, temporaryUserId, LockModeType.PESSIMISTIC_WRITE);
        if (tempUser == null) {
            return MAX_OTP_ATTEMPTS;
        }
        int attempts = tempUser.getOtpAttemptCount() + 1;
        tempUser.setOtpAttemptCount(attempts);
        if (attempts >= MAX_OTP_ATTEMPTS) {
            tempUser.setOtpExpiresAt(LocalDateTime.now());
        }
        entityManager.flush();
        return attempts;
    }
}
