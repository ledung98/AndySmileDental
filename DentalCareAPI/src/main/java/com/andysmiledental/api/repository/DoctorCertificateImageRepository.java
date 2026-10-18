package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.DoctorCertificateImage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface DoctorCertificateImageRepository extends JpaRepository<DoctorCertificateImage, String> {

    // Lấy toàn bộ ảnh bằng cấp của 1 bác sĩ, sắp xếp theo display_order tăng dần
    List<DoctorCertificateImage> findByStaffStaffIdOrderByDisplayOrderAsc(String staffId);

    // Tìm ảnh theo id và staffId — dùng để kiểm tra bác sĩ chỉ xoá ảnh của chính mình
    Optional<DoctorCertificateImage> findByIdAndStaffStaffId(String id, String staffId);
}
