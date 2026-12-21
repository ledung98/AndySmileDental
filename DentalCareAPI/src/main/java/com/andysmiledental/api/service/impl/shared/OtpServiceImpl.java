package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.entity.TemporaryUser;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.OtpRejectedException;
import com.andysmiledental.api.repository.TemporaryUserRepository;
import com.andysmiledental.api.service.interfaces.shared.IOtpService;
import lombok.RequiredArgsConstructor;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class OtpServiceImpl implements IOtpService {

    // SecureRandom an toàn khi dùng chung giữa nhiều thread
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final TemporaryUserRepository temporaryUserRepository;
    private final JavaMailSender mailSender;
    private final PasswordEncoder passwordEncoder;
    private final OtpAttemptService otpAttemptService;

    // Sinh OTP 6 số ngẫu nhiên, lưu hash vào DB, gửi về email
    @Override
    @Transactional
    public void sendOtp(String phoneNumber, String email, String passwordHash) {
        long recentCount = temporaryUserRepository
                .countByPhoneNumberAndUsedFalseAndLastSentAtAfter(
                        phoneNumber, LocalDateTime.now().minusHours(1));
        if (recentCount >= 3) {
            throw new BadRequestException("Đã gửi OTP quá 3 lần trong 1 giờ. Vui lòng thử lại sau.");
        }

        // nextInt(1_000_000) cho đủ dải 000000 đến 999999; SecureRandom dùng chung, không tạo mới mỗi lần
        String otp = String.format("%06d", SECURE_RANDOM.nextInt(1_000_000));

        TemporaryUser tempUser = TemporaryUser.builder()
                .temporaryUserId(UUID.randomUUID().toString())
                .phoneNumber(phoneNumber)
                .email(email)
                .passwordHash(passwordHash)   // lưu password hash ở đây
                .otpHash(passwordEncoder.encode(otp))
                .otpExpiresAt(LocalDateTime.now().plusMinutes(5))
                .otpAttemptCount(0)
                .resendCount((int) recentCount)
                .lastSentAt(LocalDateTime.now())
                .used(false)
                .build();
        temporaryUserRepository.save(tempUser);

        SimpleMailMessage message = new SimpleMailMessage();
        message.setTo(email);
        message.setSubject("AndySmile Dental - Mã xác thực OTP");
        message.setText("Mã OTP của bạn là: " + otp + "\nMã có hiệu lực trong 5 phút. Không chia sẻ mã này cho ai.");
        mailSender.send(message);
    }

    // Xác thực OTP: kiểm tra hết hạn, số lần nhập sai, so khớp hash.
    // noRollbackFor để lần nhập sai vừa ghi được commit dù method ném lỗi (DEF-01)
    @Override
    @Transactional(noRollbackFor = OtpRejectedException.class)
    public boolean verifyOtp(String phoneNumber, String otp) {
        TemporaryUser tempUser = temporaryUserRepository
                .findTopByPhoneNumberAndUsedFalseOrderByCreatedAtDesc(phoneNumber)
                .orElseThrow(() -> new BadRequestException("Không tìm thấy phiên đăng ký. Vui lòng thử lại."));
        // Khóa dòng và đọc lại số lần sai mới nhất trước khi kiểm tra
        otpAttemptService.lockForVerification(tempUser);
        if (tempUser.isUsed()) {
            throw new BadRequestException("Phiên đăng ký đã được xác thực. Vui lòng đăng nhập.");
        }
        // Đã sai đủ số lần thì OTP này bị vô hiệu, kể cả khi lần này nhập đúng
        if (tempUser.getOtpAttemptCount() >= OtpAttemptService.MAX_OTP_ATTEMPTS) {
            throw new BadRequestException("Đã nhập sai OTP quá " + OtpAttemptService.MAX_OTP_ATTEMPTS
                    + " lần. Vui lòng yêu cầu mã OTP mới.");
        }
        // Kiểm tra hết hạn
        if (LocalDateTime.now().isAfter(tempUser.getOtpExpiresAt())) {
            throw new BadRequestException("OTP đã hết hạn. Vui lòng yêu cầu mã mới.");
        }
        // So khớp OTP
        if (!passwordEncoder.matches(otp, tempUser.getOtpHash())) {
            // Ghi nhận lần sai trong transaction hiện tại; OtpRejectedException không gây rollback
            int attempts = otpAttemptService.recordFailure(tempUser);
            int remaining = OtpAttemptService.MAX_OTP_ATTEMPTS - attempts;
            if (remaining <= 0) {
                throw new OtpRejectedException("Đã nhập sai OTP quá " + OtpAttemptService.MAX_OTP_ATTEMPTS
                        + " lần. Vui lòng yêu cầu mã OTP mới.");
            }
            throw new OtpRejectedException("OTP không đúng. Còn " + remaining + " lần thử.");
        }
        // Đánh dấu đã dùng
        tempUser.setUsed(true);
        tempUser.setVerifiedAt(LocalDateTime.now());
        temporaryUserRepository.save(tempUser);
        return true;
    }


}

