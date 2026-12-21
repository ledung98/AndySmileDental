package com.andysmiledental.api.service.impl.patient;

import com.andysmiledental.api.dto.request.patient.CreatePatientProfileRequest;
import com.andysmiledental.api.dto.request.patient.UpdatePatientProfileRequest;
import com.andysmiledental.api.dto.response.patient.PatientProfileResponse;
import com.andysmiledental.api.entity.*;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.AccountRepository;
import com.andysmiledental.api.repository.PatientProfileRepository;
import com.andysmiledental.api.repository.NationRepository;
import com.andysmiledental.api.repository.WardRepository;
import com.andysmiledental.api.repository.PatientRepository;
import com.andysmiledental.api.service.interfaces.patient.IPatientProfileService;
import com.andysmiledental.api.service.impl.shared.CodeGenerator;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class PatientProfileServiceImpl implements IPatientProfileService {

    private final PatientProfileRepository patientProfileRepository;
    private final AccountRepository accountRepository;
    private final NationRepository nationRepository;
    private final WardRepository wardRepository;
    private final PatientRepository patientRepository;
    private final CodeGenerator codeGenerator;

    // Lấy danh sách profile chưa xoá của account đang đăng nhập
    @Override
    public List<PatientProfileResponse> getMyProfiles(String accountId) {
        Account account = findAccount(accountId);
        return patientProfileRepository.findByAccountAndDeletedFalse(account)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // Lấy chi tiết một profile theo id; kiểm tra ownership
    @Override
    public PatientProfileResponse getProfileById(String profileId, String accountId) {
        Account account = findAccount(accountId);
        PatientProfile profile = patientProfileRepository
                .findByPatientProfileIdAndAccount(profileId, account)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy profile"));
        return toResponse(profile);
    }

    // Tạo profile mới; profile đầu tiên tự động SELF, các profile sau bắt buộc truyền relationshipType và không được là SELF
    @Override
    @Transactional
    public PatientProfileResponse createProfile(CreatePatientProfileRequest request, String accountId) {
        Account account = findAccount(accountId);

        // Xác định đây có phải profile đầu tiên không
        long existingCount = patientProfileRepository.countByAccountAndDeletedFalse(account);
        boolean isFirst = existingCount == 0;

        // Xác định relationship_type: profile đầu tiên bắt buộc SELF, các profile sau không được là SELF
        int relationshipType;
        if (isFirst) {
            relationshipType = 0; // SELF
        } else {
            if (request.getRelationshipType() == null) {
                throw new BadRequestException("Vui lòng chọn quan hệ với bệnh nhân");
            }
            if (request.getRelationshipType() < 0 || request.getRelationshipType() > 4) {
                throw new BadRequestException("Loại quan hệ không hợp lệ");
            }
            if (request.getRelationshipType() == 0) {
                throw new BadRequestException("Mỗi tài khoản chỉ được có 1 hồ sơ chính (SELF)");
            }
            relationshipType = request.getRelationshipType();
        }

        // Tạo entity Patient mới gắn với profile này
        // Nếu là hồ sơ SELF: tự động lấy SĐT và email từ account (không tin vào dữ liệu FE gửi lên)
        // Nếu là hồ sơ liên kết: dùng SĐT và email do FE truyền (thông tin của người thân)
        String resolvedPhone = isFirst ? account.getPhoneNumber() : request.getPhoneNumber();
        String resolvedEmail = isFirst ? account.getEmail()       : request.getEmail();

        Patient patient = Patient.builder()
                .patientId(UUID.randomUUID().toString())
                .patientCode(codeGenerator.nextPatientCode())
                .fullName(request.getFullName())
                .phoneNumber(resolvedPhone)
                .email(resolvedEmail)
                .identityNumber(normalizeIdentityNumber(request.getIdentityNumber()))
                .gender(request.getGender())
                .dateOfBirth(parseDateOfBirth(request.getDateOfBirth()))
                .bloodType(request.getBloodType())
                .allergyNote(request.getAllergyNote())
                .medicalHistory(request.getMedicalHistory())
                .deleted(false)
                .build();

        // Resolve ward nếu có
        Ward ward = null;
        if (request.getWardId() != null) {
            ward = wardRepository.findById(request.getWardId())
                    .orElseThrow(() -> new NotFoundException("Không tìm thấy phường/xã"));
        }

        // Resolve nation nếu có
        Nation nation = null;
        if (request.getNationId() != null) {
            nation = nationRepository.findById(request.getNationId())
                    .orElseThrow(() -> new NotFoundException("Không tìm thấy quốc tịch"));
        }

        // Tạo PatientProfile
        PatientProfile profile = PatientProfile.builder()
                .patientProfileId(UUID.randomUUID().toString())
                .account(account)
                .patient(patient)
                .ward(ward)
                .nation(nation)
                .relationshipType(relationshipType)
                .self(isFirst)
                .streetAddress(request.getStreetAddress())
                .defaultProfile(isFirst)
                .deleted(false)
                .build();

        // Lưu patient trước (cascade không tự động vì không có @OneToMany)
        patientRepository.save(patient);
        patientProfileRepository.save(profile);

        return toResponse(profile);
    }

    // Sửa thông tin profile; không cho sửa relationshipType nếu là profile SELF
    @Override
    @Transactional
    public PatientProfileResponse updateProfile(String profileId, UpdatePatientProfileRequest request, String accountId) {
        Account account = findAccount(accountId);
        PatientProfile profile = patientProfileRepository
                .findByPatientProfileIdAndAccount(profileId, account)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy profile"));

        if (profile.isDeleted()) {
            throw new BadRequestException("Profile đã bị xoá, không thể sửa");
        }

        // Không cho sửa relationshipType của profile SELF
        if (profile.isSelf() && request.getRelationshipType() != null
                && request.getRelationshipType() != 0) {
            throw new BadRequestException("Không thể thay đổi loại quan hệ của hồ sơ chính");
        }

        // Cập nhật thông tin Patient
        Patient patient = profile.getPatient();
        patient.setFullName(request.getFullName());
        patient.setDateOfBirth(parseDateOfBirth(request.getDateOfBirth()));
        patient.setGender(request.getGender());
        patient.setPhoneNumber(request.getPhoneNumber());
        patient.setEmail(request.getEmail());
        patient.setIdentityNumber(normalizeIdentityNumber(request.getIdentityNumber()));
        patient.setBloodType(request.getBloodType());
        patient.setAllergyNote(request.getAllergyNote());
        patient.setMedicalHistory(request.getMedicalHistory());

        // Cập nhật ward và nation
        if (request.getWardId() != null) {
            Ward ward = wardRepository.findById(request.getWardId())
                    .orElseThrow(() -> new NotFoundException("Không tìm thấy phường/xã"));
            profile.setWard(ward);
        } else {
            profile.setWard(null);
        }

        if (request.getNationId() != null) {
            Nation nation = nationRepository.findById(request.getNationId())
                    .orElseThrow(() -> new NotFoundException("Không tìm thấy quốc tịch"));
            profile.setNation(nation);
        } else {
            profile.setNation(null);
        }

        // Cập nhật các field của profile
        profile.setStreetAddress(request.getStreetAddress());
        if (!profile.isSelf() && request.getRelationshipType() != null) {
            profile.setRelationshipType(request.getRelationshipType());
        }

        patientRepository.save(patient);
        patientProfileRepository.save(profile);

        return toResponse(profile);
    }

    // Xoá mềm profile; chặn nếu đang có booking PENDING(0) hoặc BOOKED(1)
    @Override
    @Transactional
    public void deleteProfile(String profileId, String accountId) {
        Account account = findAccount(accountId);
        PatientProfile profile = patientProfileRepository
                .findByPatientProfileIdAndAccount(profileId, account)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy profile"));

        if (profile.isDeleted()) {
            throw new BadRequestException("Profile đã bị xoá trước đó");
        }

        // Không cho xoá profile SELF
        if (profile.isSelf()) {
            throw new BadRequestException("Không thể xoá hồ sơ chính của tài khoản");
        }

        // Kiểm tra booking đang active
        if (patientProfileRepository.hasActiveBooking(profileId)) {
            throw new ConflictException("Không thể xoá profile đang có lịch hẹn chờ xử lý");
        }

        profile.setDeleted(true);
        patientProfileRepository.save(profile);
    }

    // Khôi phục profile đã xoá mềm
    @Override
    @Transactional
    public PatientProfileResponse restoreProfile(String profileId, String accountId) {
        Account account = findAccount(accountId);
        PatientProfile profile = patientProfileRepository
                .findByPatientProfileIdAndAccount(profileId, account)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy profile"));

        if (!profile.isDeleted()) {
            throw new BadRequestException("Profile chưa bị xoá");
        }

        profile.setDeleted(false);
        patientProfileRepository.save(profile);

        return toResponse(profile);
    }

    // Chuẩn hóa CCCD trước khi lưu: null, rỗng hoặc chỉ khoảng trắng thì trả về null
    // để cột UNIQUE identity_number không bị trùng giá trị "" giữa nhiều hồ sơ
    private String normalizeIdentityNumber(String raw) {
        if (raw == null) {
            return null;
        }
        String trimmed = raw.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    // Tìm account theo id, throw NotFoundException nếu không có
    private Account findAccount(String accountId) {
        return accountRepository.findById(accountId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản"));
    }

    // Map entity PatientProfile sang DTO response
    private PatientProfileResponse toResponse(PatientProfile p) {
        Patient patient = p.getPatient();
        return PatientProfileResponse.builder()
                .patientProfileId(p.getPatientProfileId())
                .patientId(patient.getPatientId())
                .patientCode(patient.getPatientCode())
                .fullName(patient.getFullName())
                .phoneNumber(patient.getPhoneNumber())
                .email(patient.getEmail())
                .identityNumber(patient.getIdentityNumber())
                .gender(patient.getGender())
                .dateOfBirth(patient.getDateOfBirth())
                .bloodType(patient.getBloodType())
                .allergyNote(patient.getAllergyNote())
                .medicalHistory(patient.getMedicalHistory())
                .relationshipType(p.getRelationshipType())
                .self(p.isSelf())
                .defaultProfile(p.isDefaultProfile())
                .deleted(p.isDeleted())
                .streetAddress(p.getStreetAddress())
                .wardId(p.getWard() != null ? p.getWard().getWardId() : null)
                .wardName(p.getWard() != null ? p.getWard().getWardName() : null)
                .nationId(p.getNation() != null ? p.getNation().getNationId() : null)
                .nationName(p.getNation() != null ? p.getNation().getNationName() : null)
                .createdAt(p.getCreatedAt())
                .updatedAt(p.getUpdatedAt())
                .build();
    }

    // Ngày sinh không được ở tương lai (DEF-10)
    private LocalDate parseDateOfBirth(String value) {
        LocalDate date = LocalDate.parse(value);
        if (date.isAfter(LocalDate.now())) {
            throw new BadRequestException("Ngày sinh không được ở tương lai");
        }
        return date;
    }
}
