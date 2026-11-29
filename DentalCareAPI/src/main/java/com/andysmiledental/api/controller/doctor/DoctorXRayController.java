package com.andysmiledental.api.controller.doctor;

import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.doctor.XRayImageResponse;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.interfaces.doctor.IXRayService;
import com.andysmiledental.api.service.interfaces.patient.IPatientMedicalRecordService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequiredArgsConstructor
public class DoctorXRayController {

    private final IXRayService xRayService;
    private final IPatientMedicalRecordService patientMedicalRecordService;

    /* Bác sĩ upload ảnh X-quang cho 1 phiếu khám */
    @PostMapping("/api/doctor/medical-records/{medicalRecordId}/xray")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<XRayImageResponse>> upload(
            @PathVariable String medicalRecordId,
            @RequestPart("file") MultipartFile file,
            @RequestPart(value = "caption", required = false) String caption,
            @RequestPart(value = "reason", required = false) String reason) {
        XRayImageResponse response = xRayService.upload(medicalRecordId, file, caption, reason);
        return ResponseEntity.ok(ApiResponse.success("Upload ảnh X-quang thành công", response));
    }

    /* Bác sĩ lấy danh sách ảnh X-quang của 1 phiếu khám */
    @GetMapping("/api/doctor/medical-records/{medicalRecordId}/xray")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<List<XRayImageResponse>>> getList(
            @PathVariable String medicalRecordId) {
        List<XRayImageResponse> list = xRayService.getByMedicalRecord(medicalRecordId);
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách ảnh X-quang thành công", list));
    }

    /* Bác sĩ xóa 1 ảnh X-quang theo id */
    @DeleteMapping("/api/doctor/xray/{imageId}")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<Void>> delete(
            @PathVariable Long imageId,
            @RequestParam(value = "reason", required = false) String reason) {
        xRayService.delete(imageId, reason);
        return ResponseEntity.ok(ApiResponse.success("Xóa ảnh X-quang thành công"));
    }

    /* Bệnh nhân xem ảnh X-quang của phiếu khám (readonly) */
    @GetMapping("/api/patient/medical-records/{medicalRecordId}/xray")
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<ApiResponse<List<XRayImageResponse>>> getListForPatient(
            @PathVariable String medicalRecordId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        patientMedicalRecordService.validateMedicalRecordAccess(medicalRecordId, userDetails.getAccountId());
        List<XRayImageResponse> list = xRayService.getByMedicalRecord(medicalRecordId);
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách ảnh X-quang thành công", list));
    }
}
