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
import com.andysmiledental.api.exception.OtpRejectedException;
import com.andysmiledental.api.repository.*;
import com.andysmiledental.api.security.JwtTokenProvider;
import com.andysmiledental.api.service.interfaces.shared.IAuthService;
import com.andysmiledental.api.service.interfaces.shared.IOtpService;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseCookie;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URI;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthServiceImpl implements IAuthService {

    private final AccountRepository accountRepository;
    private final RoleRepository roleRepository;
    private final PatientRepository patientRepository;
    private final CodeGenerator codeGenerator;
    private final PatientProfileRepository patientProfileRepository;
    private final TemporaryUserRepository temporaryUserRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;
    private final IOtpService otpService;
    private final LoginAttemptService loginAttemptService;

    // Message chung cho mọi trường hợp sai thông tin đăng nhập
    static final String INVALID_CREDENTIALS_MESSAGE = "Thông tin đăng nhập không chính xác.";

    // Hash BCrypt giả, sinh một lần với cùng cost như hash thật, dùng khi định danh không tồn tại
    private volatile String dummyPasswordHash;

    // Client ID OAuth của hệ thống, dùng để kiểm tra claim aud của ID token Google
    @Value("${google.client-id:}")
    private String googleClientId;

    private static final String GOOGLE_TOKENINFO_URL = "https://oauth2.googleapis.com/tokeninfo";
    private static final Set<String> GOOGLE_ISSUERS = Set.of("accounts.google.com", "https://accounts.google.com");
    private static final String GOOGLE_INVALID_TOKEN_MESSAGE = "Google token không hợp lệ.";
    private static final String GOOGLE_STAFF_REJECT_MESSAGE =
            "Không thể đăng nhập bằng Google. Vui lòng dùng tài khoản và mật khẩu.";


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

    // Bước 2: xác thực OTP, tạo account với role PATIENT, tự động claim patient nếu có.
    // noRollbackFor: OTP sai thì chưa tạo gì, chỉ commit số lần sai do OtpServiceImpl ghi (DEF-01)
    @Override
    @Transactional(noRollbackFor = OtpRejectedException.class)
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
        // Dùng bản trả về của save: id tự gán nên Spring Data merge và bản gốc vẫn là transient,
        // gắn bản gốc vào patient_profile sẽ gây TransientPropertyValueException khi commit
        account = accountRepository.save(account);

        // Gắn hồ sơ walk-in cũ chỉ khi email hồ sơ trùng email vừa xác minh OTP
        claimExistingPatientProfiles(account, request.getPhoneNumber(), tempUser.getEmail());
    }

    // Gắn hồ sơ bệnh nhân cũ (tạo tại quầy, chưa có tài khoản) vào tài khoản vừa đăng ký.
    // Số điện thoại chưa được xác minh nên không đủ để chứng minh quyền sở hữu hồ sơ;
    // chỉ gắn khi hồ sơ có email và email đó trùng email đã xác minh bằng OTP.
    // Các trường hợp khác bỏ qua im lặng, người đăng ký không biết có hồ sơ cũ hay không.
    void claimExistingPatientProfiles(Account account, String phoneNumber, String verifiedEmail) {
        String normalizedVerifiedEmail = normalizeEmail(verifiedEmail);
        if (normalizedVerifiedEmail == null) {
            return;
        }
        patientRepository.findByPhoneNumberAndDeletedFalse(phoneNumber)
                .filter(patient -> normalizedVerifiedEmail.equals(normalizeEmail(patient.getEmail())))
                .ifPresent(patient -> {
                    List<PatientProfile> profiles = patientProfileRepository.findByPatientAndAccountIsNull(patient);
                    profiles.forEach(profile -> {
                        profile.setAccount(account);
                        patientProfileRepository.save(profile);
                    });
                    if (!profiles.isEmpty()) {
                        // Chỉ ghi patientId, không ghi số điện thoại hay email
                        log.info("Đã gắn {} hồ sơ của patientId={} vào tài khoản mới", profiles.size(), patient.getPatientId());
                    }
                });
    }

    // Chuẩn hóa email để so sánh: bỏ khoảng trắng, không phân biệt hoa thường; rỗng thì trả null
    private static String normalizeEmail(String email) {
        if (email == null || email.isBlank()) {
            return null;
        }
        return email.trim().toLowerCase(java.util.Locale.ROOT);
    }



    // Đăng nhập: xác thực phone/email + password, set JWT cookie, trả LoginResponse.
    // Không để lộ định danh có tồn tại hay không: sai định danh và sai mật khẩu trả cùng message, cùng status,
    // cùng có bước BCrypt và cùng quy tắc chờ (TASK-S5).
    @Override
    @Transactional
    public LoginResponse login(LoginRequest request, HttpServletResponse response) {
        LocalDateTime now = LocalDateTime.now();
        Optional<Account> found = accountRepository
                .findByPhoneNumberOrEmail(request.getIdentifier(), request.getIdentifier());

        if (found.isEmpty()) {
            // Định danh không tồn tại: đếm trong bộ nhớ để hành vi chờ giống tài khoản thật
            Duration wait = loginAttemptService.unknownIdentifierWait(request.getIdentifier(), now);
            if (!wait.isZero()) {
                throw new BadRequestException(throttleMessage(wait));
            }
            // Chạy BCrypt với hash giả để thời gian phản hồi tương đương tài khoản có thật
            passwordEncoder.matches(request.getPassword(), dummyPasswordHash());
            loginAttemptService.recordUnknownFailure(request.getIdentifier(), now);
            throw new BadRequestException(INVALID_CREDENTIALS_MESSAGE);
        }
        Account account = found.get();

        // Đang trong thời gian chờ do sai nhiều lần: từ chối trước khi kiểm mật khẩu
        Duration wait = LoginAttemptService.remainingWait(account.getLockedUntil(), now);
        if (!wait.isZero()) {
            throw new BadRequestException(throttleMessage(wait));
        }

        if (!passwordEncoder.matches(request.getPassword(), account.getPasswordHash())) {
            // Ghi nhận lần đăng nhập sai trong transaction riêng, tránh bị rollback
            loginAttemptService.recordFailedAttempt(account.getAccountId());
            throw new BadRequestException(INVALID_CREDENTIALS_MESSAGE);
        }

        // Từ đây mật khẩu đã đúng mới được báo lý do khóa hoặc ngừng hoạt động
        if (account.isLocked()) {
            LocalDateTime lockedUntil = account.getLockedUntil();
            if (lockedUntil != null && lockedUntil.isBefore(now)) {
                // Khóa brute-force kiểu cũ (code trước TASK-S5 bật cờ locked) đã hết hạn: mở khóa
                account.setLocked(false);
            } else {
                throw new BadRequestException("Tài khoản đang bị khóa. Vui lòng liên hệ phòng khám.");
            }
        }
        if (!account.isActive() || account.isDeleted()) {
            throw new BadRequestException("Tài khoản không hoạt động.");
        }

        // Reset số lần sai và thời hạn chờ khi đăng nhập thành công
        account.setFailedLoginAttempts(0);
        account.setLockedUntil(null);
        account.setLastLoginAt(now);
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

    // Lấy hash giả, sinh lần đầu khi cần để không chậm lúc khởi động
    private String dummyPasswordHash() {
        String hash = dummyPasswordHash;
        if (hash == null) {
            hash = passwordEncoder.encode(UUID.randomUUID().toString());
            dummyPasswordHash = hash;
        }
        return hash;
    }

    // Message khi đang trong thời gian chờ, giống nhau cho định danh có hay không tồn tại
    static String throttleMessage(Duration wait) {
        long seconds = Math.max(1, (wait.toMillis() + 999) / 1000);
        if (seconds < 60) {
            return "Bạn đã nhập sai nhiều lần. Vui lòng thử lại sau " + seconds + " giây.";
        }
        long minutes = (seconds + 59) / 60;
        return "Bạn đã nhập sai nhiều lần. Vui lòng thử lại sau " + minutes + " phút.";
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

    // Đăng nhập bằng Google: xác minh ID token với Google, chỉ cho tài khoản PATIENT,
    // tìm hoặc tạo account PATIENT theo email đã xác minh, phát JWT như login thường
    @Override
    @Transactional
    public LoginResponse googleLogin(GoogleLoginRequest request, HttpServletResponse response) {
        if (request.getIdToken() == null || request.getIdToken().isBlank()) {
            throw new BadRequestException(GOOGLE_INVALID_TOKEN_MESSAGE);
        }
        JsonNode claims = fetchGoogleTokenInfo(request.getIdToken());
        GoogleIdentity identity = verifyGoogleClaims(claims, googleClientId, Instant.now().getEpochSecond());
        String email = identity.email();
        String fullName = identity.fullName();

        // Tài khoản nhân viên trùng email không được đăng nhập bằng Google
        Optional<Account> existingAccount = accountRepository.findByEmail(email);
        existingAccount.ifPresent(AuthServiceImpl::ensurePatientOnlyAccount);

        // Dùng account bệnh nhân có sẵn theo email, nếu chưa có thì tạo mới với role PATIENT
        Account account = existingAccount.orElseGet(() -> {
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

    // Gọi endpoint tokeninfo của Google để xác minh chữ ký và lấy claims của ID token.
    // Google trả 400 khi token sai hoặc hết hạn; mọi lỗi đều quy về một message chung, không log token.
    JsonNode fetchGoogleTokenInfo(String idToken) {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(Duration.ofSeconds(5));
        requestFactory.setReadTimeout(Duration.ofSeconds(5));
        RestTemplate restTemplate = new RestTemplate(requestFactory);
        URI uri = UriComponentsBuilder.fromUriString(GOOGLE_TOKENINFO_URL)
                .queryParam("id_token", "{idToken}")
                .build(idToken);
        try {
            String rawJson = restTemplate.getForObject(uri, String.class);
            return new ObjectMapper().readTree(rawJson);
        } catch (Exception e) {
            log.info("Google tokeninfo từ chối hoặc không phản hồi: {}", e.getClass().getSimpleName());
            throw new BadRequestException(GOOGLE_INVALID_TOKEN_MESSAGE);
        }
    }

    // Kiểm tra claims của ID token: đúng client (aud), đúng issuer, chưa hết hạn, email đã xác minh.
    // Tách riêng, nhận thời điểm hiện tại làm tham số để unit test không cần gọi mạng.
    static GoogleIdentity verifyGoogleClaims(JsonNode claims, String expectedClientId, long nowEpochSeconds) {
        if (claims == null || claims.has("error") || claims.has("error_description")) {
            throw rejectGoogleToken("tokeninfo trả lỗi");
        }
        String aud = claims.path("aud").asText("");
        if (expectedClientId == null || expectedClientId.isBlank() || !aud.equals(expectedClientId)) {
            throw rejectGoogleToken("aud không khớp client-id");
        }
        if (!GOOGLE_ISSUERS.contains(claims.path("iss").asText(""))) {
            throw rejectGoogleToken("iss không hợp lệ");
        }
        long exp;
        try {
            exp = Long.parseLong(claims.path("exp").asText(""));
        } catch (NumberFormatException e) {
            throw rejectGoogleToken("exp không hợp lệ");
        }
        if (exp <= nowEpochSeconds) {
            throw rejectGoogleToken("token đã hết hạn");
        }
        // tokeninfo trả email_verified dạng chuỗi "true"; asText cũng đúng nếu là kiểu boolean
        if (!"true".equalsIgnoreCase(claims.path("email_verified").asText(""))) {
            throw rejectGoogleToken("email chưa xác minh");
        }
        String email = claims.path("email").asText("").trim();
        if (email.isBlank()) {
            throw rejectGoogleToken("thiếu email");
        }
        return new GoogleIdentity(email, claims.path("name").asText(""));
    }

    // Ghi lý do từ chối vào log (không kèm token) và trả exception với message chung cho client
    private static BadRequestException rejectGoogleToken(String reason) {
        log.info("Từ chối đăng nhập Google: {}", reason);
        return new BadRequestException(GOOGLE_INVALID_TOKEN_MESSAGE);
    }

    // Chỉ tài khoản bệnh nhân được đăng nhập bằng Google; nhân viên phải dùng mật khẩu.
    // Account có staff hoặc có bất kỳ role nào khác PATIENT đều bị từ chối.
    static void ensurePatientOnlyAccount(Account account) {
        boolean hasStaff = account.getStaff() != null;
        boolean patientOnly = !account.getRoles().isEmpty() && account.getRoles().stream()
                .map(Role::getRoleName)
                .allMatch("PATIENT"::equals);
        if (hasStaff || !patientOnly) {
            throw new BadRequestException(GOOGLE_STAFF_REJECT_MESSAGE);
        }
    }

    // Thông tin lấy từ ID token Google đã xác minh
    record GoogleIdentity(String email, String fullName) {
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

        // Sinh patient_code theo định dạng BN-yyyyMMdd-NNNN, thống nhất với các luồng tạo bệnh nhân khác
        String patientCode = codeGenerator.nextPatientCode();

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

