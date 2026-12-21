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

    // Khóa dòng temporary_user và đọc lại số liệu mới nhất từ DB.
    // Gọi trước mọi bước kiểm tra để các request verify cùng phiên chạy lần lượt,
    // request sau luôn thấy số lần sai mà request trước đã ghi.
    @Transactional(propagation = Propagation.MANDATORY)
    public void lockForVerification(TemporaryUser tempUser) {
        entityManager.refresh(tempUser, LockModeType.PESSIMISTIC_WRITE);
    }

    // Ghi nhận một lần nhập sai OTP trên dòng đã khóa và trả về tổng số lần sai sau khi tăng.
    // Chạy chung transaction với verifyOtp (MANDATORY), nên mỗi request chỉ giữ một kết nối DB.
    // Trước đây method này dùng REQUIRES_NEW, cần kết nối thứ hai trong khi vẫn giữ kết nối đầu;
    // với pool 2 kết nối, hai request sai đồng thời chờ nhau đến hết thời gian chờ (DEF-01).
    // Số đếm không bị rollback vì verifyOtp ném OtpRejectedException, lớp được khai báo noRollbackFor.
    // Không tăng quá ngưỡng; khi đạt ngưỡng, OTP bị vô hiệu bằng cách cho hết hạn ngay.
    @Transactional(propagation = Propagation.MANDATORY)
    public int recordFailure(TemporaryUser tempUser) {
        int attempts = Math.min(tempUser.getOtpAttemptCount() + 1, MAX_OTP_ATTEMPTS);
        tempUser.setOtpAttemptCount(attempts);
        if (attempts >= MAX_OTP_ATTEMPTS) {
            tempUser.setOtpExpiresAt(LocalDateTime.now());
        }
        entityManager.flush();
        return attempts;
    }
}
