package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.dto.request.auth.*;
import com.andysmiledental.api.dto.request.auth.CompleteProfileRequest;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.client.RestTemplate;
import com.andysmiledental.api.dto.response.auth.LoginResponse;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Patient;
import com.andysmiledental.api.entity.PatientProfile;
import com.andysmiledental.api.entity.Role;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.*;
import com.andysmiledental.api.security.JwtTokenProvider;
import com.andysmiledental.api.service.interfaces.shared.IAuthService;
import com.andysmiledental.api.service.interfaces.shared.IOtpService;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseCookie;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AuthServiceImpl implements IAuthService {

    private final AccountRepository accountRepository;
    private final RoleRepository roleRepository;
    private final PatientRepository patientRepository;
    private final PatientProfileRepository patientProfileRepository;
    private final TemporaryUserRepository temporaryUserRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;
    private final IOtpService otpService;
    private final LoginAttemptService loginAttemptService;

    @Value("${security.lockout-duration-minutes:30}")
    private int lockoutDurationMinutes;


    // Bước 1: kiểm tra trùng phone/email rồi gửi OTP về email
    @Override
    @Transactional
    public void register(RegisterRequest request) {
        if (accountRepository.existsByPhoneNumber(request.getPhoneNumber())) {
            throw new ConflictException("Số điện thoại đã được sử dụng.");
        }
        if (accountRepository.existsByEmail(request.getEmail())) {
            throw new ConflictException("Email đã được sử dụng.");
        }
        // Hash password ngay từ bước register, lưu vào temporary_user
        String passwordHash = passwordEncoder.encode(request.getPassword());
        otpService.sendOtp(request.getPhoneNumber(), request.getEmail(), passwordHash);
    }

    // Bước 2: xác thực OTP, tạo account với role PATIENT, tự động claim patient nếu có
    @Override
    @Transactional
    public void verifyOtp(VerifyOtpRequest request) {
        // Lấy thông tin phiên đăng ký
        var tempUser = temporaryUserRepository
                .findTopByPhoneNumberAndUsedFalseOrderByCreatedAtDesc(request.getPhoneNumber())
                .orElseThrow(() -> new BadRequestException("Không tìm thấy phiên đăng ký."));

        // Xác thực OTP
        otpService.verifyOtp(request.getPhoneNumber(), request.getOtp());

        // Tạo account với role PATIENT
        Role patientRole = roleRepository.findByRoleName("PATIENT")
                .orElseThrow(() -> new NotFoundException("Role PATIENT không tồn tại."));

        String accountId = UUID.randomUUID().toString();
        Account account = Account.builder()
                .accountId(accountId)
                .phoneNumber(request.getPhoneNumber())
                .email(tempUser.getEmail())
                .passwordHash(tempUser.getPasswordHash())  // lấy từ temporary_user
                .failedLoginAttempts(0)
                .noshowCount(0)
                .consecutiveNoshowCount(0)
                .noshowUnlockCount(0)
                .cancelCount(0)
                .locked(false)
                .active(true)
                .deleted(false)
                .roles(Set.of(patientRole))
                .build();
        accountRepository.save(account);

        // Auto-claim patient cùng SĐT chưa gắn account
        patientRepository.findByPhoneNumberAndDeletedFalse(request.getPhoneNumber())
                .ifPresent(patient -> {
                    patientProfileRepository.findByPatientAndAccountIsNull(patient)
                            .forEach(profile -> {
                                profile.setAccount(account);
                                patientProfileRepository.save(profile);
                            });
                });
    }



    // Đăng nhập: xác thực phone/email + password, set JWT cookie, trả LoginResponse
    @Override
    @Transactional
    public LoginResponse login(LoginRequest request, HttpServletResponse response) {
        // Tìm account theo phone hoặc email
        Account account = accountRepository
                .findByPhoneNumberOrEmail(request.getIdentifier(), request.getIdentifier())
                .orElseThrow(() -> new BadRequestException("Tài khoản không tồn tại."));

        // Kiểm tra tài khoản bị khoá, tự mở khóa nếu đã hết thời gian
        if (account.isLocked()) {
            LocalDateTime lockedSince = account.getLastFailedLoginAt();
            if (lockedSince != null && lockedSince.plusMinutes(lockoutDurationMinutes).isBefore(LocalDateTime.now())) {
                // Hết thời gian khóa, tự động mở khóa và tiếp tục xử lý
                loginAttemptService.resetAttempts(account.getAccountId());
                account.setLocked(false);
                account.setFailedLoginAttempts(0);
            } else {
                throw new BadRequestException("Tài khoản đang bị khóa tạm thời. Vui lòng thử lại sau " + lockoutDurationMinutes + " phút.");
            }
        }
        if (!account.isActive() || account.isDeleted()) {
            throw new BadRequestException("Tài khoản không hoạt động.");
        }

        if (!passwordEncoder.matches(request.getPassword(), account.getPasswordHash())) {
            // Ghi nhận lần đăng nhập sai trong transaction riêng, tránh bị rollback
            loginAttemptService.recordFailedAttempt(account.getAccountId());
            throw new BadRequestException("Mật khẩu không đúng.");
        }

        // Reset failed attempts khi đăng nhập thành công
        account.setFailedLoginAttempts(0);
        account.setLocked(false);
        account.setLastLoginAt(LocalDateTime.now());
        accountRepository.save(account);

        // Set JWT vào httpOnly cookie
        ResponseCookie cookie = jwtTokenProvider.generateTokenCookie(account.getAccountId());
        response.addHeader("Set-Cookie", cookie.toString());

        // Load roles để trả về
        Account accountWithRoles = accountRepository
                .findByIdWithRoles(account.getAccountId())
                .orElse(account);

        Set<String> roles = accountWithRoles.getRoles().stream()
                .map(Role::getRoleName)
                .collect(Collectors.toSet());

        return LoginResponse.builder()
                .accountId(account.getAccountId())
                .email(account.getEmail())
                .phoneNumber(account.getPhoneNumber())
                .roles(roles)
                .staffId(account.getStaff() != null ? account.getStaff().getStaffId() : null)
                .build();
    }

    // Đổi mật khẩu: xác thực mật khẩu cũ trước khi cập nhật
    @Override
    @Transactional
    public void changePassword(ChangePasswordRequest request, String accountId) {
        Account account = accountRepository.findById(accountId)
                .orElseThrow(() -> new NotFoundException("Tài khoản không tồn tại."));

        if (!passwordEncoder.matches(request.getOldPassword(), account.getPasswordHash())) {
            throw new BadRequestException("Mật khẩu cũ không đúng.");
        }

        account.setPasswordHash(passwordEncoder.encode(request.getNewPassword()));
        account.setPasswordChangedAt(LocalDateTime.now());
        accountRepository.save(account);
    }

    // Đăng nhập bằng Google: verify id_token với Google, tìm hoặc tạo account PATIENT, phát JWT như login thường
    @Override
    @Transactional
    public LoginResponse googleLogin(GoogleLoginRequest request, HttpServletResponse response) {
        // Gọi Google userinfo API để verify access_token và lấy email/name
        String tokenInfoUrl = "https://www.googleapis.com/oauth2/v1/userinfo?access_token=" + request.getIdToken();
        RestTemplate restTemplate = new RestTemplate();
        String rawJson;
        try {
            rawJson = restTemplate.getForObject(tokenInfoUrl, String.class);
        } catch (Exception e) {
            throw new BadRequestException("Google token không hợp lệ.");
        }

        // Parse JSON lấy email và name
        String email;
        String fullName;
        try {
            ObjectMapper mapper = new ObjectMapper();
            JsonNode node = mapper.readTree(rawJson);
            // userinfo API trả "error" field nếu token không hợp lệ
            if (node.has("error")) {
                throw new BadRequestException("Google access_token không hợp lệ.");
            }
            email = node.path("email").asText("");
            fullName = node.path("name").asText("");
            if (email.isBlank()) {
                throw new BadRequestException("Không lấy được email từ Google token.");
            }
        } catch (BadRequestException e) {
            throw e;
        } catch (Exception e) {
            throw new BadRequestException("Không thể đọc thông tin từ Google token.");
        }

        // Tìm account theo email, nếu chưa có thì tạo mới với role PATIENT
        Account account = accountRepository.findByEmail(email).orElseGet(() -> {
            Role patientRole = roleRepository.findByRoleName("PATIENT")
                    .orElseThrow(() -> new NotFoundException("Role PATIENT không tồn tại."));
            String newAccountId = UUID.randomUUID().toString();
            Account newAccount = Account.builder()
                    .accountId(newAccountId)
                    .email(email)
                    .phoneNumber(null)           // Google account chưa có phone
                    .passwordHash(passwordEncoder.encode(UUID.randomUUID().toString()))  // password random, không dùng
                    .failedLoginAttempts(0)
                    .noshowCount(0)
                    .consecutiveNoshowCount(0)
                    .noshowUnlockCount(0)
                    .cancelCount(0)
                    .locked(false)
                    .active(true)
                    .deleted(false)
                    .roles(Set.of(patientRole))
                    .build();
            return accountRepository.save(newAccount);
        });

        // Kiểm tra trạng thái account
        if (account.isLocked()) {
            throw new BadRequestException("Tài khoản đã bị khoá. Vui lòng liên hệ Admin.");
        }
        if (!account.isActive() || account.isDeleted()) {
            throw new BadRequestException("Tài khoản không hoạt động.");
        }

        // Cập nhật last login
        account.setLastLoginAt(LocalDateTime.now());
        accountRepository.save(account);

        // Set JWT vào httpOnly cookie
        ResponseCookie cookie = jwtTokenProvider.generateTokenCookie(account.getAccountId());
        response.addHeader("Set-Cookie", cookie.toString());

        // Load roles
        Account accountWithRoles = accountRepository
                .findByIdWithRoles(account.getAccountId())
                .orElse(account);
        Set<String> roles = accountWithRoles.getRoles().stream()
                .map(Role::getRoleName)
                .collect(Collectors.toSet());

        // profileIncomplete = true nếu phone chưa có (account Google mới)
        boolean profileIncomplete = (account.getPhoneNumber() == null);

        return LoginResponse.builder()
                .accountId(account.getAccountId())
                .email(account.getEmail())
                .phoneNumber(account.getPhoneNumber())
                .roles(roles)
                .staffId(null)                  // PATIENT không có staffId
                .fullName(fullName)
                .profileIncomplete(profileIncomplete)
                .build();
    }

    // Bổ sung thông tin còn thiếu sau đăng nhập Google: cập nhật phone trên account,
    // tạo Patient + PatientProfile SELF nếu account chưa có hồ sơ nào
    @Override
    @Transactional
    public void completeProfile(CompleteProfileRequest request, String accountId) {
        Account account = accountRepository.findById(accountId)
                .orElseThrow(() -> new NotFoundException("Tài khoản không tồn tại."));

        // Kiểm tra phone đã được dùng bởi account khác chưa
        if (accountRepository.existsByPhoneNumber(request.getPhoneNumber())) {
            throw new ConflictException("Số điện thoại đã được sử dụng bởi tài khoản khác.");
        }

        // Cập nhật phone lên account
        account.setPhoneNumber(request.getPhoneNumber());
        accountRepository.save(account);

        // Kiểm tra account đã có PatientProfile chưa — nếu rồi thì không tạo thêm
        List<PatientProfile> existingProfiles = patientProfileRepository.findByAccountAccountId(accountId);
        if (!existingProfiles.isEmpty()) {
            return;
        }

        // Sinh patient_code theo định dạng BNyyyyMMdd-seq
        String datePrefix = "BN" + java.time.LocalDate.now().format(java.time.format.DateTimeFormatter.ofPattern("yyyyMMdd"));
        long seq = patientRepository.countByPatientCodeStartingWith(datePrefix) + 1;
        String patientCode = datePrefix + String.format("%03d", seq);

        // Lấy tên hiển thị từ email (phần trước @) nếu không có tên đầy đủ
        String emailPrefix = account.getEmail() != null
                ? account.getEmail().split("@")[0]
                : "Bệnh nhân";

        // Tạo Patient mới
        Patient patient = Patient.builder()
                .patientId(UUID.randomUUID().toString())
                .patientCode(patientCode)
                .fullName(emailPrefix)
                .phoneNumber(request.getPhoneNumber())
                .email(account.getEmail())
                .gender(request.getGender())
                .dateOfBirth(java.time.LocalDate.parse(request.getDateOfBirth()))
                .deleted(false)
                .build();
        patientRepository.save(patient);

        // Tạo PatientProfile SELF gắn với account
        PatientProfile profile = PatientProfile.builder()
                .patientProfileId(UUID.randomUUID().toString())
                .account(account)
                .patient(patient)
                .relationshipType(0)  // 0 = SELF
                .self(true)
                .defaultProfile(true)
                .deleted(false)
                .build();
        patientProfileRepository.save(profile);
    }

    // Logout: xoá JWT cookie phía client
    @Override
    public void logout(HttpServletResponse response) {
        ResponseCookie cookie = jwtTokenProvider.clearTokenCookie();
        response.addHeader("Set-Cookie", cookie.toString());
    }
}

