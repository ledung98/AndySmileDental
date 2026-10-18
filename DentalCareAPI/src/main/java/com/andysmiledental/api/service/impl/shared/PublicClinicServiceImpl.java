package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.dto.response.admin.StaffResponse;
import com.andysmiledental.api.entity.DoctorCertificateImage;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.DoctorCertificateImageRepository;
import com.andysmiledental.api.repository.StaffRepository;
import com.andysmiledental.api.service.interfaces.shared.IPublicClinicService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class PublicClinicServiceImpl implements IPublicClinicService {

    // staffType = 1 (DOCTOR), theo đúng quy ước ordinal đang dùng trong toàn bộ codebase (0=ADMIN 1=DOCTOR)
    private static final int STAFF_TYPE_DOCTOR = 1;

    private final StaffRepository staffRepository;
    private final DoctorCertificateImageRepository certificateImageRepository;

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
}
