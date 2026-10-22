package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.XRayImage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface XRayImageRepository extends JpaRepository<XRayImage, Long> {

    /* Lấy tất cả ảnh X-quang của 1 buổi khám, sắp xếp mới nhất lên đầu */
    List<XRayImage> findByMedicalRecord_MedicalRecordIdOrderByUploadedAtDesc(String medicalRecordId);

    /* Xóa toàn bộ ảnh của 1 buổi khám (dùng khi xóa medical record) */
    void deleteByMedicalRecord_MedicalRecordId(String medicalRecordId);
}
