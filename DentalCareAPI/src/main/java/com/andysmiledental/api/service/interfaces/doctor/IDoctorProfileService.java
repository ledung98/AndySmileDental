package com.andysmiledental.api.service.interfaces.doctor;

import com.andysmiledental.api.dto.request.doctor.UpdateDoctorProfileRequest;
import com.andysmiledental.api.dto.response.admin.StaffResponse;
import org.springframework.web.multipart.MultipartFile;

public interface IDoctorProfileService {

    // Lấy thông tin hồ sơ của bác sĩ đang đăng nhập
    StaffResponse getMyProfile(String accountId);

    // Cập nhật hồ sơ cá nhân bác sĩ: avatar, bio, specialization, experience_years
    StaffResponse updateMyProfile(String accountId, UpdateDoctorProfileRequest request);

    // Upload avatar từ file thật (multipart) — bác sĩ tự chọn ảnh từ máy, khác với updateMyProfile chỉ nhận URL dạng chuỗi
    StaffResponse uploadMyAvatar(String accountId, MultipartFile file);

    // Upload ảnh bìa từ file thật (multipart) — lưu lên Cloudinary, cập nhật coverImageUrl
    StaffResponse uploadMyCover(String accountId, MultipartFile file);

    // Upload ảnh bằng cấp lên Cloudinary và lưu vào bảng doctor_certificate_image
    StaffResponse uploadCertificateImage(String accountId, MultipartFile file, String caption);

    // Xóa ảnh bằng cấp: kiểm tra ảnh thuộc bác sĩ đang đăng nhập, xóa trên Cloudinary và DB
    StaffResponse deleteCertificateImage(String accountId, String imageId);
}
