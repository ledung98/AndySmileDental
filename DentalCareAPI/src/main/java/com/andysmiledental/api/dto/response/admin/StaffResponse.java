package com.andysmiledental.api.dto.response.admin;

import com.andysmiledental.api.entity.Staff;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import lombok.Data;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class StaffResponse {

    private String staffId;
    private Integer staffType;
    private String staffTypeName;

    private Integer departmentId;
    private String departmentName;

    private String fullName;
    private String phoneNumber;
    private String email;
    private String identityNumber;

    private Integer gender;
    private String genderName;

    private Integer degree;
    private String degreeName;

    private LocalDate dateOfBirth;
    private LocalDate hireDate;

    private String avatarUrl;
    private String coverImageUrl;
    private String bio;
    private String education;
    private String certifications;
    private String futureDirection;
    private String profileSlug;
    private List<CertificateImageDto> certificateImages;
    private String specialization;
    private Integer experienceYears;

    private boolean headOfDepartment;
    private boolean active;
    private boolean deleted;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    // Account info
    private String accountId;
    private boolean accountLocked;

    // DTO nhúng — chứa id để FE có thể gọi DELETE /certificate-images/{id}
    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CertificateImageDto {
        private String id;
        private String imageUrl;
        private String caption;
        private Integer displayOrder;
    }

    // Map từ entity Staff sang StaffResponse
    public static StaffResponse from(Staff staff, String accountId, boolean accountLocked) {
        return StaffResponse.builder()
                .staffId(staff.getStaffId())
                .staffType(staff.getStaffType())
                .staffTypeName(staff.getStaffType() == 0 ? "ADMIN" : "DOCTOR")
                .departmentId(staff.getDepartment() != null ? staff.getDepartment().getDepartmentId() : null)
                .departmentName(staff.getDepartment() != null ? staff.getDepartment().getDepartmentName() : null)
                .fullName(staff.getFullName())
                .phoneNumber(staff.getPhoneNumber())
                .email(staff.getEmail())
                .identityNumber(staff.getIdentityNumber())
                .gender(staff.getGender())
                .genderName(resolveGender(staff.getGender()))
                .degree(staff.getDegree())
                .degreeName(resolveDegree(staff.getDegree()))
                .dateOfBirth(staff.getDateOfBirth())
                .hireDate(staff.getHireDate())
                .avatarUrl(staff.getAvatarUrl())
                .coverImageUrl(staff.getCoverImageUrl())
                .bio(staff.getBio())
                .education(staff.getEducation())
                .certifications(staff.getCertifications())
                .futureDirection(staff.getFutureDirection())
                .profileSlug(staff.getProfileSlug())
                .specialization(staff.getSpecialization())
                .experienceYears(staff.getExperienceYears())
                .certificateImages(null) // caller tự fill sau khi query riêng
                .headOfDepartment(staff.isHeadOfDepartment())
                .active(staff.isActive())
                .deleted(staff.isDeleted())
                .createdAt(staff.getCreatedAt())
                .updatedAt(staff.getUpdatedAt())
                .accountId(accountId)
                .accountLocked(accountLocked)
                .build();
    }

    // Overload không có account (dùng khi chưa cần thông tin account)
    public static StaffResponse from(Staff staff) {
        return from(staff, null, false);
    }

    private static String resolveGender(Integer gender) {
        if (gender == null) return null;
        return switch (gender) {
            case 0 -> "Nam";
            case 1 -> "Nữ";
            default -> "Khác";
        };
    }

    private static String resolveDegree(Integer degree) {
        if (degree == null) return null;
        return switch (degree) {
            case 0 -> "Bác sĩ";
            case 1 -> "Chuyên khoa I";
            case 2 -> "Chuyên khoa II";
            case 3 -> "Thạc sĩ";
            case 4 -> "Tiến sĩ";
            case 5 -> "Giáo sư";
            default -> null;
        };
    }
}

