package com.andysmiledental.api.service.impl.doctor;

import com.andysmiledental.api.dto.response.doctor.XRayImageResponse;
import com.andysmiledental.api.entity.MedicalRecord;
import com.andysmiledental.api.entity.XRayImage;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.MedicalRecordRepository;
import com.andysmiledental.api.repository.XRayImageRepository;
import com.andysmiledental.api.service.interfaces.doctor.IXRayService;
import com.andysmiledental.api.service.interfaces.shared.IFileStorageService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@Service
@RequiredArgsConstructor
public class XRayServiceImpl implements IXRayService {

    private final XRayImageRepository xRayImageRepository;
    private final MedicalRecordRepository medicalRecordRepository;
    private final IFileStorageService fileStorageService;
    private final DoctorRecordAccessGuard accessGuard;
    private final ClinicalAttachmentEditPolicy editPolicy;

    /* Upload ảnh X-quang:
       1. Kiểm tra medical_record tồn tại
       2. Đẩy ảnh lên Cloudinary vào folder xray/{medicalRecordId}
       3. Lưu URL trả về vào bảng xray_image */
    @Override
    @Transactional
    public XRayImageResponse upload(String medicalRecordId, MultipartFile file, String caption, String reason) {
        MedicalRecord record = medicalRecordRepository.findById(medicalRecordId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy phiếu khám: " + medicalRecordId));
        // Chỉ bác sĩ chủ lịch của booking được upload; kiểm trước khi đẩy file lên Cloudinary
        accessGuard.checkCanWrite(record);
        // Ca đã hoàn thành chuyên môn: chỉ bổ sung trong ngày, có lý do và lưu lịch sử
        editPolicy.checkAndRecord(record, reason, "Thêm ảnh X-quang");

        // Cloudinary URL được lưu trực tiếp vào image_path
        String imageUrl = fileStorageService.storePublicImage(file, "xray/" + medicalRecordId);

        XRayImage image = XRayImage.builder()
                .medicalRecord(record)
                .imagePath(imageUrl)
                .caption(caption)
                .build();

        XRayImage saved = xRayImageRepository.save(image);
        return toResponse(saved);
    }

    /* Lấy toàn bộ ảnh X-quang của 1 phiếu khám, mới nhất lên đầu */
    @Override
    public List<XRayImageResponse> getByMedicalRecord(String medicalRecordId) {
        MedicalRecord record = medicalRecordRepository.findById(medicalRecordId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy phiếu khám: " + medicalRecordId));
        // Bác sĩ chỉ xem được khi đã có booking với hồ sơ bệnh nhân này
        accessGuard.checkCanRead(record);
        return xRayImageRepository
                .findByMedicalRecord_MedicalRecordIdOrderByUploadedAtDesc(medicalRecordId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    /* Xóa ảnh: xóa file trên Cloudinary trước, sau đó xóa record trong DB */
    @Override
    @Transactional
    public void delete(Long imageId, String reason) {
        XRayImage image = xRayImageRepository.findById(imageId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy ảnh X-quang: " + imageId));
        // Tìm phiếu khám của ảnh rồi kiểm bác sĩ chủ lịch, trước khi xóa file trên Cloudinary
        accessGuard.checkCanWrite(image.getMedicalRecord());
        // Ca đã hoàn thành chuyên môn: xoá ảnh cũng là bổ sung hồ sơ, phải có lý do
        editPolicy.checkAndRecord(image.getMedicalRecord(), reason, "Xoá ảnh X-quang");

        // Xóa file vật lý trên Cloudinary (best-effort, không throw nếu lỗi)
        fileStorageService.deletePublicFile(image.getImagePath());

        xRayImageRepository.delete(image);
    }

    /* Chuyển entity sang DTO response, imagePath = Cloudinary URL = imageUrl */
    private XRayImageResponse toResponse(XRayImage image) {
        return XRayImageResponse.builder()
                .id(image.getId())
                .imageUrl(image.getImagePath())
                .caption(image.getCaption())
                .uploadedAt(image.getUploadedAt())
                .build();
    }
}
