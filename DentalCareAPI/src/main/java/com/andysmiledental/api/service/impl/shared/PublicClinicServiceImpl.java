package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.dto.response.admin.StaffResponse;
import com.andysmiledental.api.dto.response.clinic.ClinicInfoResponse;
import com.andysmiledental.api.entity.DoctorCertificateImage;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.entity.SystemConfig;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.DoctorCertificateImageRepository;
import com.andysmiledental.api.repository.StaffRepository;
import com.andysmiledental.api.repository.SystemConfigRepository;
import com.andysmiledental.api.service.interfaces.shared.IPublicClinicService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class PublicClinicServiceImpl implements IPublicClinicService {

    // staffType = 1 (DOCTOR), theo đúng quy ước ordinal đang dùng trong toàn bộ codebase (0=ADMIN 1=DOCTOR)
    private static final int STAFF_TYPE_DOCTOR = 1;

    // Danh sách key được phép lộ ra công khai; key cấu hình nghiệp vụ khác (OTP, khoá slot...) không bao giờ trả về
    private static final List<String> CLINIC_INFO_KEYS = List.of(
            "clinic_name", "clinic_phone", "clinic_email", "clinic_address", "clinic_hours", "clinic_map_url");

    private final StaffRepository staffRepository;
    private final DoctorCertificateImageRepository certificateImageRepository;
    private final SystemConfigRepository systemConfigRepository;

    /**
     * Lấy danh sách bác sĩ đang active cho landing page.
     * Dùng overload StaffResponse.from(staff) không kèm accountId/accountLocked
     * vì đây là dữ liệu công khai, không lộ thông tin tài khoản nội bộ.
     */
    @Override
    public List<StaffResponse> getFeaturedDoctors() {
        List<Staff> doctors = staffRepository
                .findByStaffTypeAndActiveTrueAndDeletedFalseOrderByExperienceYearsDesc(STAFF_TYPE_DOCTOR);
        return doctors.stream()
                .map(StaffResponse::from)
                .toList();
    }

    /**
     * Lấy chi tiết 1 bác sĩ theo slug cho trang tiểu sử công khai (B58/B59).
     * Kèm danh sách ảnh bằng cấp để hiển thị gallery. Không lộ accountId/accountLocked vì là dữ liệu public.
     */
    @Override
    public StaffResponse getDoctorBySlug(String slug) {
        Staff staff = staffRepository.findByProfileSlugAndActiveTrueAndDeletedFalse(slug)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy bác sĩ"));

        StaffResponse response = StaffResponse.from(staff);
        List<StaffResponse.CertificateImageDto> certImages = certificateImageRepository
                .findByStaffStaffIdOrderByDisplayOrderAsc(staff.getStaffId())
                .stream()
                .map(img -> new StaffResponse.CertificateImageDto(
                        img.getId(),
                        img.getImageUrl(),
                        img.getCaption(),
                        img.getDisplayOrder()
                ))
                .toList();
        response.setCertificateImages(certImages);
        return response;
    }

    /**
     * Lấy chi tiết 1 bác sĩ theo staffId — dùng khi bác sĩ chưa có profileSlug.
     * Logic map certificate images giống getDoctorBySlug.
     */
    @Override
    public StaffResponse getDoctorById(String staffId) {
        Staff staff = staffRepository.findById(staffId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy bác sĩ"));

        StaffResponse response = StaffResponse.from(staff);
        List<StaffResponse.CertificateImageDto> certImages = certificateImageRepository
                .findByStaffStaffIdOrderByDisplayOrderAsc(staff.getStaffId())
                .stream()
                .map(img -> new StaffResponse.CertificateImageDto(
                        img.getId(),
                        img.getImageUrl(),
                        img.getCaption(),
                        img.getDisplayOrder()
                ))
                .toList();
        response.setCertificateImages(certImages);
        return response;
    }

    // Đọc các key clinic_* trong danh sách cho phép. Giờ làm lưu một dòng, các mục cách nhau bằng dấu chấm phẩy
    @Override
    public ClinicInfoResponse getClinicInfo() {
        Map<String, String> values = systemConfigRepository.findAllById(CLINIC_INFO_KEYS).stream()
                .filter(c -> c.getConfigValue() != null && !c.getConfigValue().isBlank())
                .collect(Collectors.toMap(SystemConfig::getConfigKey, c -> c.getConfigValue().trim()));
        String hours = values.get("clinic_hours");
        return ClinicInfoResponse.builder()
                .name(values.get("clinic_name"))
                .phone(values.get("clinic_phone"))
                .email(values.get("clinic_email"))
                .address(values.get("clinic_address"))
                .workingHours(hours == null ? List.of() : Arrays.stream(hours.split(";"))
                        .map(String::trim)
                        .filter(line -> !line.isEmpty())
                        .toList())
                .mapUrl(safeMapUrl(values.get("clinic_map_url")))
                .build();
    }

    // Link bản đồ chỉ nhận https để FE gắn thẳng vào thẻ a mà không lo link javascript:
    private String safeMapUrl(String url) {
        return url != null && url.toLowerCase().startsWith("https://") ? url : null;
    }
}
