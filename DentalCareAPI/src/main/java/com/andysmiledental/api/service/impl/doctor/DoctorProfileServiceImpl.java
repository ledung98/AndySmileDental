package com.andysmiledental.api.service.impl.doctor;

import com.andysmiledental.api.dto.request.doctor.UpdateDoctorProfileRequest;
import com.andysmiledental.api.dto.response.admin.StaffResponse;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.DoctorCertificateImage;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.AccountRepository;
import com.andysmiledental.api.repository.DoctorCertificateImageRepository;
import com.andysmiledental.api.repository.StaffRepository;
import com.andysmiledental.api.service.interfaces.doctor.IDoctorProfileService;
import com.andysmiledental.api.service.interfaces.shared.IFileStorageService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.text.Normalizer;
import java.util.List;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class DoctorProfileServiceImpl implements IDoctorProfileService {

    private final AccountRepository accountRepository;
    private final StaffRepository staffRepository;
    private final DoctorCertificateImageRepository certificateImageRepository;
    private final IFileStorageService fileStorageService;

    // Lấy hồ sơ cá nhân: tìm account → tìm staff liên kết → map sang StaffResponse kèm danh sách ảnh bằng cấp
    @Override
    public StaffResponse getMyProfile(String accountId) {
        Account account = accountRepository.findById(accountId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản"));

        Staff staff = staffRepository.findById(account.getStaff().getStaffId())
                .orElseThrow(() -> new NotFoundException("Không tìm thấy thông tin bác sĩ"));

        StaffResponse response = StaffResponse.from(staff, accountId, account.isLocked());
        // Gắn danh sách ảnh bằng cấp (có id) để FE xóa được từng ảnh riêng
        response.setCertificateImages(toCertDtoList(staff.getStaffId()));
        return response;
    }

    // Cập nhật các field bác sĩ được phép tự sửa: avatar, coverImage, bio, specialization, experienceYears
    // Các field như fullName, phone, email, degree do Admin quản lý — không cho phép sửa ở đây
    @Override
    @Transactional
    public StaffResponse updateMyProfile(String accountId, UpdateDoctorProfileRequest request) {
        Account account = accountRepository.findById(accountId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản"));

        Staff staff = staffRepository.findById(account.getStaff().getStaffId())
                .orElseThrow(() -> new NotFoundException("Không tìm thấy thông tin bác sĩ"));

        // Chỉ cập nhật field nếu client truyền lên (không null)
        if (request.getAvatarUrl() != null) {
            staff.setAvatarUrl(request.getAvatarUrl());
        }
        if (request.getCoverImageUrl() != null) {
            staff.setCoverImageUrl(request.getCoverImageUrl());
        }
        if (request.getBio() != null) {
            staff.setBio(request.getBio());
        }
        if (request.getSpecialization() != null) {
            staff.setSpecialization(request.getSpecialization());
        }
        if (request.getExperienceYears() != null) {
            staff.setExperienceYears(request.getExperienceYears());
        }
        if (request.getEducation() != null) {
            staff.setEducation(request.getEducation());
        }
        if (request.getCertifications() != null) {
            staff.setCertifications(request.getCertifications());
        }
        if (request.getFutureDirection() != null) {
            staff.setFutureDirection(request.getFutureDirection());
        }
        // Tự sinh slug từ fullName nếu chưa có (chỉ sinh 1 lần, không ghi đè sau)
        if (staff.getProfileSlug() == null || staff.getProfileSlug().isBlank()) {
            staff.setProfileSlug(generateSlug(staff.getFullName()));
        }

        Staff saved = staffRepository.save(staff);
        StaffResponse response = StaffResponse.from(saved, accountId, account.isLocked());
        response.setCertificateImages(toCertDtoList(saved.getStaffId()));
        return response;
    }

    // Sinh slug từ tiếng Việt: bỏ dấu, chường hoá, thay khoảng trắng bằng gạch nối
    private String generateSlug(String fullName) {
        String normalized = Normalizer.normalize(fullName, Normalizer.Form.NFD);
        String slug = Pattern.compile("\\p{InCombiningDiacriticalMarks}+").matcher(normalized).replaceAll("");
        slug = slug.toLowerCase().replaceAll("đ", "d").replaceAll("[^a-z0-9\\s-]", "").trim().replaceAll("\\s+", "-");
        return slug;
    }

    // Upload avatar từ file thật: upload lên Cloudinary, xóa avatar cũ, cập nhật avatarUrl mới vào DB
    @Override
    @Transactional
    public StaffResponse uploadMyAvatar(String accountId, MultipartFile file) {
        Account account = accountRepository.findById(accountId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản"));

        Staff staff = staffRepository.findById(account.getStaff().getStaffId())
                .orElseThrow(() -> new NotFoundException("Không tìm thấy thông tin bác sĩ"));

        String oldAvatarUrl = staff.getAvatarUrl();
        String newAvatarUrl = fileStorageService.storePublicImage(file, "avatars");
        staff.setAvatarUrl(newAvatarUrl);

        Staff saved = staffRepository.save(staff);
        // Xóa ảnh cũ trên Cloudinary sau khi lưu URL mới thành công, tránh rác storage
        fileStorageService.deletePublicFile(oldAvatarUrl);

        return StaffResponse.from(saved, accountId, account.isLocked());
    }

    // Upload ảnh bìa từ file thật: upload lên Cloudinary, xóa ảnh bìa cũ, cập nhật coverImageUrl mới vào DB
    @Override
    @Transactional
    public StaffResponse uploadMyCover(String accountId, MultipartFile file) {
        Account account = accountRepository.findById(accountId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản"));

        Staff staff = staffRepository.findById(account.getStaff().getStaffId())
                .orElseThrow(() -> new NotFoundException("Không tìm thấy thông tin bác sĩ"));

        String oldCoverUrl = staff.getCoverImageUrl();
        String newCoverUrl = fileStorageService.storePublicImage(file, "covers");
        staff.setCoverImageUrl(newCoverUrl);

        Staff saved = staffRepository.save(staff);
        // Xóa ảnh bìa cũ trên Cloudinary sau khi lưu URL mới thành công
        fileStorageService.deletePublicFile(oldCoverUrl);

        return StaffResponse.from(saved, accountId, account.isLocked());
    }

    // Upload ảnh bằng cấp: lưu lên Cloudinary, tạo bản ghi doctor_certificate_image, trả lại profile cập nhật
    @Override
    @Transactional
    public StaffResponse uploadCertificateImage(String accountId, MultipartFile file, String caption) {
        Account account = accountRepository.findById(accountId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản"));

        Staff staff = staffRepository.findById(account.getStaff().getStaffId())
                .orElseThrow(() -> new NotFoundException("Không tìm thấy thông tin bác sĩ"));

        String imageUrl = fileStorageService.storePublicImage(file, "certificates");

        // Tính display_order = số ảnh hiện tại + 1 để ảnh mới luôn nằm cuối
        int nextOrder = certificateImageRepository.findByStaffStaffIdOrderByDisplayOrderAsc(staff.getStaffId()).size();
        DoctorCertificateImage image = DoctorCertificateImage.builder()
                .id(UUID.randomUUID().toString())
                .staff(staff)
                .imageUrl(imageUrl)
                .caption(caption)
                .displayOrder(nextOrder)
                .build();
        certificateImageRepository.save(image);

        StaffResponse response = StaffResponse.from(staff, accountId, account.isLocked());
        response.setCertificateImages(toCertDtoList(staff.getStaffId()));
        return response;
    }

    // Xóa ảnh bằng cấp: kiểm tra thuộc bác sĩ đang đăng nhập, xóa trên Cloudinary rồi xóa DB
    @Override
    @Transactional
    public StaffResponse deleteCertificateImage(String accountId, String imageId) {
        Account account = accountRepository.findById(accountId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản"));

        Staff staff = staffRepository.findById(account.getStaff().getStaffId())
                .orElseThrow(() -> new NotFoundException("Không tìm thấy thông tin bác sĩ"));

        DoctorCertificateImage image = certificateImageRepository
                .findByIdAndStaffStaffId(imageId, staff.getStaffId())
                .orElseThrow(() -> new NotFoundException("Không tìm thấy ảnh hoặc bạn không có quyền xóa ảnh này"));

        String imageUrl = image.getImageUrl();
        certificateImageRepository.delete(image);
        fileStorageService.deletePublicFile(imageUrl);

        StaffResponse response = StaffResponse.from(staff, accountId, account.isLocked());
        response.setCertificateImages(toCertDtoList(staff.getStaffId()));
        return response;
    }

    // Helper: map danh sách DoctorCertificateImage → CertificateImageDto (có id để FE gọi DELETE)
    private List<StaffResponse.CertificateImageDto> toCertDtoList(String staffId) {
        return certificateImageRepository
                .findByStaffStaffIdOrderByDisplayOrderAsc(staffId)
                .stream()
                .map(img -> new StaffResponse.CertificateImageDto(
                        img.getId(),
                        img.getImageUrl(),
                        img.getCaption(),
                        img.getDisplayOrder()
                ))
                .toList();
    }
}

