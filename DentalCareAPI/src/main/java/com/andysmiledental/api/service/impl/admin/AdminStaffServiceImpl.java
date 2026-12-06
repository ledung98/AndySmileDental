package com.andysmiledental.api.service.impl.admin;

import com.andysmiledental.api.dto.request.admin.CreateStaffRequest;
import com.andysmiledental.api.dto.request.admin.UpdateStaffRequest;
import com.andysmiledental.api.dto.response.admin.StaffResponse;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.AccountRole;
import com.andysmiledental.api.entity.Department;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.util.SlugUtil;
import com.andysmiledental.api.repository.AccountRepository;
import com.andysmiledental.api.repository.DepartmentRepository;
import com.andysmiledental.api.repository.StaffRepository;
import com.andysmiledental.api.repository.AccountRoleRepository;
import com.andysmiledental.api.service.interfaces.admin.IAdminStaffService;
import com.andysmiledental.api.service.interfaces.shared.IFileStorageService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDate;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AdminStaffServiceImpl implements IAdminStaffService {

    private final StaffRepository staffRepository;
    private final AccountRepository accountRepository;
    private final AccountRoleRepository accountRoleRepository;
    private final DepartmentRepository departmentRepository;
    private final PasswordEncoder passwordEncoder;
    private final IFileStorageService fileStorageService;

    // Lấy danh sách staff có filter tên, loại, khoa, trạng thái — phân trang
    @Override
    public Page<StaffResponse> getAll(String fullName, Integer staffType, Integer departmentId, Boolean isActive, int page, int size) {
        return staffRepository
                .findAllWithFilter(fullName, staffType, departmentId, isActive, PageRequest.of(page, size))
                .map(staff -> {
                    // Lấy thông tin account tương ứng để trả về accountId và trạng thái khoá
                    Account account = accountRepository.findByStaff_StaffId(staff.getStaffId()).orElse(null);
                    String accountId = account != null ? account.getAccountId() : null;
                    boolean locked = account != null && account.isLocked();
                    return StaffResponse.from(staff, accountId, locked);
                });
    }

    // Lấy chi tiết 1 staff theo staffId
    @Override
    public StaffResponse getById(String staffId) {
        Staff staff = findStaffOrThrow(staffId);
        Account account = accountRepository.findByStaff_StaffId(staffId).orElse(null);
        String accountId = account != null ? account.getAccountId() : null;
        boolean locked = account != null && account.isLocked();
        return StaffResponse.from(staff, accountId, locked);
    }

    // Tạo staff mới: tạo Staff → tạo Account với password mặc định → gán role tương ứng
    @Override
    @Transactional
    public StaffResponse create(CreateStaffRequest request) {
        // Kiểm tra staffType hợp lệ: 0=ADMIN, 1=DOCTOR, 2=RECEPTIONIST
        if (request.getStaffType() < 0 || request.getStaffType() > 2) {
            throw new BadRequestException("staffType chỉ nhận 0 (ADMIN), 1 (DOCTOR) hoặc 2 (RECEPTIONIST)");
        }

        // Kiểm tra trùng phone và email trong bảng staff
        if (staffRepository.existsByPhoneNumberAndDeletedFalse(request.getPhoneNumber())) {
            throw new ConflictException("Số điện thoại '" + request.getPhoneNumber() + "' đã tồn tại");
        }
        if (request.getEmail() != null && staffRepository.existsByEmailAndDeletedFalse(request.getEmail())) {
            throw new ConflictException("Email '" + request.getEmail() + "' đã tồn tại");
        }
        // Chuẩn hóa CCCD: rỗng hoặc khoảng trắng coi như không nhập, chỉ kiểm tra trùng khi có giá trị thật
        String identityNumber = normalizeIdentityNumber(request.getIdentityNumber());
        if (identityNumber != null && staffRepository.existsByIdentityNumberAndDeletedFalse(identityNumber)) {
            throw new ConflictException("Số CCCD '" + identityNumber + "' đã tồn tại");
        }

        // Kiểm tra trùng phone và email trong bảng account
        if (accountRepository.existsByPhoneNumber(request.getPhoneNumber())) {
            throw new ConflictException("Số điện thoại '" + request.getPhoneNumber() + "' đã được dùng trong hệ thống");
        }
        if (request.getEmail() != null && accountRepository.existsByEmail(request.getEmail())) {
            throw new ConflictException("Email '" + request.getEmail() + "' đã được dùng trong hệ thống");
        }

        // Lấy Department nếu có
        Department department = null;
        if (request.getDepartmentId() != null) {
            department = departmentRepository.findByDepartmentIdAndDeletedFalse(request.getDepartmentId())
                    .orElseThrow(() -> new NotFoundException("Không tìm thấy khoa với id: " + request.getDepartmentId()));
        }

        // Tạo Staff
        Staff staff = Staff.builder()
                .staffId(UUID.randomUUID().toString())
                .staffType(request.getStaffType())
                .department(department)
                .fullName(request.getFullName())
                .phoneNumber(request.getPhoneNumber())
                .email(request.getEmail())
                .identityNumber(identityNumber)
                .gender(request.getGender() != null ? request.getGender() : 2)
                .degree(request.getDegree())
                .dateOfBirth(request.getDateOfBirth() != null ? LocalDate.parse(request.getDateOfBirth()) : null)
                .hireDate(request.getHireDate() != null ? LocalDate.parse(request.getHireDate()) : null)
                .specialization(request.getSpecialization())
                .experienceYears(request.getExperienceYears() != null ? request.getExperienceYears() : 0)
                .headOfDepartment(false)
                .active(true)
                .deleted(false)
                .build();
        // Tự sinh profileSlug ngay khi tạo bác sĩ mới — không đợi bác sĩ tự cập nhật hồ sơ
        // Chỉ DOCTOR (staffType=1) mới có trang hồ sơ công khai, ADMIN và RECEPTIONIST không cần slug
        if (request.getStaffType() == 1) {
            // profile_slug là UNIQUE trên toàn bảng staff nên kiểm trùng cả nhân viên đã xoá
            staff.setProfileSlug(SlugUtil.uniqueSlug(request.getFullName(), "bac-si", staffRepository::existsByProfileSlug));
        }
        staffRepository.save(staff);

        // Password mặc định theo loại nhân viên
        String rawPassword;
        if (request.getStaffType() == 0) {
            rawPassword = "Admin@123";
        } else if (request.getStaffType() == 1) {
            rawPassword = "Doctor@123";
        } else {
            rawPassword = "Receptionist@123";
        }

        // Tạo Account gắn với Staff vừa tạo
        Account account = Account.builder()
                .accountId(UUID.randomUUID().toString())
                .staff(staff)
                .phoneNumber(request.getPhoneNumber())
                .email(request.getEmail())
                .passwordHash(passwordEncoder.encode(rawPassword))
                .failedLoginAttempts(0)
                .noshowCount(0)
                .consecutiveNoshowCount(0)
                .noshowUnlockCount(0)
                .cancelCount(0)
                .locked(false)
                .active(true)
                .deleted(false)
                .build();
        accountRepository.save(account);

        // Gán role: staffType=0 → ADMIN(role_id=1), staffType=1 → DOCTOR(role_id=2), staffType=2 → RECEPTIONIST(role_id=4)
        int roleId;
        if (request.getStaffType() == 0) {
            roleId = 1;
        } else if (request.getStaffType() == 1) {
            roleId = 2;
        } else {
            roleId = 4;
        }
        AccountRole accountRole = new AccountRole(account.getAccountId(), roleId);
        accountRoleRepository.save(accountRole);

        return StaffResponse.from(staff, account.getAccountId(), false);
    }

    // Cập nhật thông tin staff: không thay đổi staffType và account
    @Override
    @Transactional
    public StaffResponse update(String staffId, UpdateStaffRequest request) {
        Staff staff = findStaffOrThrow(staffId);

        // Kiểm tra trùng phone, email, identityNumber với staff khác
        if (request.getPhoneNumber() != null
                && staffRepository.existsByPhoneNumberExcludingId(request.getPhoneNumber(), staffId)) {
            throw new ConflictException("Số điện thoại '" + request.getPhoneNumber() + "' đã tồn tại");
        }
        if (request.getEmail() != null
                && staffRepository.existsByEmailExcludingId(request.getEmail(), staffId)) {
            throw new ConflictException("Email '" + request.getEmail() + "' đã tồn tại");
        }
        // CCCD: request null nghĩa là không đổi; chuỗi (kể cả rỗng) được chuẩn hóa, rỗng thì xóa CCCD
        String normalizedIdentityNumber = normalizeIdentityNumber(request.getIdentityNumber());
        if (normalizedIdentityNumber != null
                && staffRepository.existsByIdentityNumberExcludingId(normalizedIdentityNumber, staffId)) {
            throw new ConflictException("Số CCCD '" + normalizedIdentityNumber + "' đã tồn tại");
        }

        // Cập nhật department nếu có thay đổi
        if (request.getDepartmentId() != null) {
            Department department = departmentRepository.findByDepartmentIdAndDeletedFalse(request.getDepartmentId())
                    .orElseThrow(() -> new NotFoundException("Không tìm thấy khoa với id: " + request.getDepartmentId()));
            staff.setDepartment(department);
        }

        // Cập nhật các field còn lại nếu không null
        if (request.getFullName() != null) staff.setFullName(request.getFullName());
        if (request.getPhoneNumber() != null) staff.setPhoneNumber(request.getPhoneNumber());
        if (request.getEmail() != null) staff.setEmail(request.getEmail());
        if (request.getIdentityNumber() != null) staff.setIdentityNumber(normalizedIdentityNumber);
        if (request.getGender() != null) staff.setGender(request.getGender());
        if (request.getDegree() != null) staff.setDegree(request.getDegree());
        if (request.getDateOfBirth() != null) staff.setDateOfBirth(LocalDate.parse(request.getDateOfBirth()));
        if (request.getHireDate() != null) staff.setHireDate(LocalDate.parse(request.getHireDate()));
        if (request.getAvatarUrl() != null) staff.setAvatarUrl(request.getAvatarUrl());
        if (request.getCoverImageUrl() != null) staff.setCoverImageUrl(request.getCoverImageUrl());
        if (request.getBio() != null) staff.setBio(request.getBio());
        if (request.getSpecialization() != null) staff.setSpecialization(request.getSpecialization());
        if (request.getExperienceYears() != null) staff.setExperienceYears(request.getExperienceYears());

        staffRepository.save(staff);

        Account account = accountRepository.findByStaff_StaffId(staffId).orElse(null);
        String accountId = account != null ? account.getAccountId() : null;
        boolean locked = account != null && account.isLocked();
        return StaffResponse.from(staff, accountId, locked);
    }

    // Xoá mềm staff: set deleted = true
    @Override
    @Transactional
    public void delete(String staffId) {
        Staff staff = findStaffOrThrow(staffId);
        staff.setDeleted(true);
        staff.setActive(false);
        staffRepository.save(staff);
    }

    // Kích hoạt / vô hiệu hoá staff
    @Override
    @Transactional
    public StaffResponse toggleActive(String staffId) {
        Staff staff = findStaffOrThrow(staffId);
        staff.setActive(!staff.isActive());
        staffRepository.save(staff);

        Account account = accountRepository.findByStaff_StaffId(staffId).orElse(null);
        String accountId = account != null ? account.getAccountId() : null;
        boolean locked = account != null && account.isLocked();
        return StaffResponse.from(staff, accountId, locked);
    }

    // Khoá / mở khoá account của staff
    // Rule 17: không được khoá Admin duy nhất còn active trong hệ thống
    @Override
    @Transactional
    public StaffResponse toggleLockAccount(String staffId) {
        Staff staff = findStaffOrThrow(staffId);
        Account account = accountRepository.findByStaff_StaffId(staffId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy account của staff: " + staffId));

        // Nếu đang mở khoá và chuẩn bị khoá → kiểm tra có phải Admin duy nhất không
        if (!account.isLocked()) {
            if (staff.getStaffType() == 0) {
                long activeAdminCount = accountRepository.countActiveAdminAccounts();
                if (activeAdminCount <= 1) {
                    throw new BadRequestException("Không thể khoá tài khoản Admin duy nhất còn active trong hệ thống");
                }
            }
            account.setLocked(true);
        } else {
            // Mở khoá: reset failed_login_attempts, không reset cancel_count hay noshow_count
            account.setLocked(false);
            account.setFailedLoginAttempts(0);
            account.setLockedUntil(null);
        }

        accountRepository.save(account);
        return StaffResponse.from(staff, account.getAccountId(), account.isLocked());
    }

    // Helper: tìm staff chưa xoá hoặc ném NotFoundException
    private Staff findStaffOrThrow(String staffId) {
        return staffRepository.findByStaffIdAndDeletedFalse(staffId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy nhân viên với id: " + staffId));
    }

    // Chuẩn hóa CCCD trước khi lưu: null, rỗng hoặc chỉ khoảng trắng thì trả về null để cột UNIQUE không bị trùng ""
    private String normalizeIdentityNumber(String raw) {
        if (raw == null) {
            return null;
        }
        String trimmed = raw.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }


    // Upload avatar hộ cho staff: lưu file vật lý, xóa avatar cũ (nếu có), cập nhật avatarUrl mới
    @Override
    @Transactional
    public StaffResponse uploadAvatar(String staffId, MultipartFile file) {
        Staff staff = findStaffOrThrow(staffId);

        String oldAvatarUrl = staff.getAvatarUrl();
        String newAvatarUrl = fileStorageService.storePublicImage(file, "avatars");
        staff.setAvatarUrl(newAvatarUrl);
        staffRepository.save(staff);
        fileStorageService.deletePublicFile(oldAvatarUrl);

        Account account = accountRepository.findByStaff_StaffId(staffId).orElse(null);
        String accountId = account != null ? account.getAccountId() : null;
        boolean locked = account != null && account.isLocked();
        return StaffResponse.from(staff, accountId, locked);
    }
}

