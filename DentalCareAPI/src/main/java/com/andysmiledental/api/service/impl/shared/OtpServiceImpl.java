package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.entity.TemporaryUser;
import com.andysmiledental.api.exception.BadRequestException;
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

    private final TemporaryUserRepository temporaryUserRepository;
    private final JavaMailSender mailSender;
    private final PasswordEncoder passwordEncoder;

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

        String otp = String.format("%06d", new SecureRandom().nextInt(999999));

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

    // Xác thực OTP: kiểm tra hết hạn, số lần nhập sai, so khớp hash
    @Override
    @Transactional
    public boolean verifyOtp(String phoneNumber, String otp) {
        TemporaryUser tempUser = temporaryUserRepository
                .findTopByPhoneNumberAndUsedFalseOrderByCreatedAtDesc(phoneNumber)
                .orElseThrow(() -> new BadRequestException("Không tìm thấy phiên đăng ký. Vui lòng thử lại."));
        // Kiểm tra hết hạn
        if (LocalDateTime.now().isAfter(tempUser.getOtpExpiresAt())) {
            throw new BadRequestException("OTP đã hết hạn. Vui lòng yêu cầu mã mới.");
        }
        // Kiểm tra số lần nhập sai (tối đa 3 lần)
        if (tempUser.getOtpAttemptCount() >= 3) {
            throw new BadRequestException("Đã nhập sai OTP quá 3 lần. Phiên đăng ký bị khoá, vui lòng bắt đầu lại.");
        }
        // So khớp OTP
        if (!passwordEncoder.matches(otp, tempUser.getOtpHash())) {
            tempUser.setOtpAttemptCount(tempUser.getOtpAttemptCount() + 1);
            temporaryUserRepository.save(tempUser);
            int remaining = 3 - tempUser.getOtpAttemptCount();
            throw new BadRequestException("OTP không đúng. Còn " + remaining + " lần thử.");
        }
        // Đánh dấu đã dùng
        tempUser.setUsed(true);
        tempUser.setVerifiedAt(LocalDateTime.now());
        temporaryUserRepository.save(tempUser);
        return true;
    }


}

