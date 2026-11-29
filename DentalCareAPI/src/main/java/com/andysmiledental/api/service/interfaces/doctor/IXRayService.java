package com.andysmiledental.api.service.interfaces.doctor;

import com.andysmiledental.api.dto.response.doctor.XRayImageResponse;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

public interface IXRayService {

    /* Upload 1 ảnh X-quang gắn với buổi khám; reason bắt buộc khi ca đã hoàn thành chuyên môn */
    XRayImageResponse upload(String medicalRecordId, MultipartFile file, String caption, String reason);

    /* Lấy danh sách ảnh của 1 buổi khám */
    List<XRayImageResponse> getByMedicalRecord(String medicalRecordId);

    /* Xóa 1 ảnh (xóa file trên Cloudinary + xóa record DB); reason bắt buộc khi ca đã hoàn thành chuyên môn */
    void delete(Long imageId, String reason);
}
