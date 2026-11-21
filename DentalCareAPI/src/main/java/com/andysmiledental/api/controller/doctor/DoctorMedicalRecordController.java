package com.andysmiledental.api.controller.doctor;

import com.andysmiledental.api.dto.request.doctor.CreateMedicalRecordRequest;
import com.andysmiledental.api.dto.request.doctor.CreateRecordEntryRequest;
import com.andysmiledental.api.dto.request.doctor.UpdateMedicalRecordRequest;
import com.andysmiledental.api.dto.request.doctor.UpdateRecordEntryRequest;
import com.andysmiledental.api.dto.request.doctor.AmendMedicalRecordRequest;
import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.doctor.MedicalRecordResponse;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.interfaces.shared.IMedicalRecordService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/doctor")
@RequiredArgsConstructor
@PreAuthorize("hasRole('DOCTOR')")
public class DoctorMedicalRecordController {

    private final IMedicalRecordService medicalRecordService;

    // Tạo MedicalRecord mới cho booking đang IN_PROGRESS
    @PostMapping("/bookings/{bookingId}/medical-record")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<MedicalRecordResponse> createMedicalRecord(
            @PathVariable String bookingId,
            @Valid @RequestBody CreateMedicalRecordRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        // Lấy staffId từ JWT — bác sĩ phải có staffId
        String staffId = userDetails.getStaffId();
        if (staffId == null) {
            throw new BadRequestException("Tài khoản không gắn với bác sĩ nào");
        }

        MedicalRecordResponse response = medicalRecordService
                .createMedicalRecord(bookingId, request, staffId);

        return ApiResponse.success("Tạo phiếu khám thành công", response);
    }

    // Cập nhật trực tiếp MedicalRecord khi booking đang IN_PROGRESS.
    @PutMapping("/medical-records/{medicalRecordId}")
    public ApiResponse<MedicalRecordResponse> updateMedicalRecord(
            @PathVariable String medicalRecordId,
            @Valid @RequestBody UpdateMedicalRecordRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        String staffId = userDetails.getStaffId();
        if (staffId == null) {
            throw new BadRequestException("Tài khoản không gắn với bác sĩ nào");
        }

        MedicalRecordResponse response = medicalRecordService
                .updateMedicalRecord(medicalRecordId, request, staffId);

        return ApiResponse.success("Cập nhật phiếu khám thành công", response);
    }

    // Bổ sung phiếu khám sau DONE trong cùng ngày và lưu lý do chỉnh sửa.
    @PostMapping("/medical-records/{medicalRecordId}/amend")
    public ApiResponse<MedicalRecordResponse> amendMedicalRecord(
            @PathVariable String medicalRecordId,
            @Valid @RequestBody AmendMedicalRecordRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        String staffId = userDetails.getStaffId();
        if (staffId == null) {
            throw new BadRequestException("Tài khoản không gắn với bác sĩ nào");
        }

        MedicalRecordResponse response = medicalRecordService
                .amendMedicalRecord(medicalRecordId, request, staffId);
        return ApiResponse.success("Bổ sung phiếu khám thành công", response);
    }

    // Thêm RecordEntry chi tiết vào MedicalRecord đã có
    @PostMapping("/medical-records/{medicalRecordId}/entries")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<MedicalRecordResponse> addRecordEntry(
            @PathVariable String medicalRecordId,
            @Valid @RequestBody CreateRecordEntryRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        String staffId = userDetails.getStaffId();
        if (staffId == null) {
            throw new BadRequestException("Tài khoản không gắn với bác sĩ nào");
        }

        MedicalRecordResponse response = medicalRecordService
                .addRecordEntry(medicalRecordId, request, staffId);

        return ApiResponse.success("Thêm chi tiết khám thành công", response);
    }

    // Cập nhật RecordEntry đã có
    @PutMapping("/record-entries/{recordEntryId}")
    public ApiResponse<MedicalRecordResponse> updateRecordEntry(
            @PathVariable String recordEntryId,
            @Valid @RequestBody UpdateRecordEntryRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        String staffId = userDetails.getStaffId();
        if (staffId == null) {
            throw new BadRequestException("Tài khoản không gắn với bác sĩ nào");
        }

        MedicalRecordResponse response = medicalRecordService
                .updateRecordEntry(recordEntryId, request, staffId);

        return ApiResponse.success("Cập nhật chi tiết khám thành công", response);
    }

    // Bác sĩ xem MedicalRecord theo bookingId (phải là chủ lịch)
    @GetMapping("/bookings/{bookingId}/medical-record")
    public ApiResponse<MedicalRecordResponse> getMedicalRecord(
            @PathVariable String bookingId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        String staffId = userDetails.getStaffId();
        if (staffId == null) {
            throw new BadRequestException("Tài khoản không gắn với bác sĩ nào");
        }

        MedicalRecordResponse response = medicalRecordService
                .getMedicalRecord(bookingId, staffId);

        return ApiResponse.success("Lấy phiếu khám thành công", response);
    }

    // Bất kỳ bác sĩ nào xem toàn bộ lịch sử khám của bệnh nhân — chỉ đọc
    @GetMapping("/patients/{patientId}/medical-history")
    public ApiResponse<List<MedicalRecordResponse>> getPatientMedicalHistory(
            @PathVariable String patientId) {

        List<MedicalRecordResponse> history = medicalRecordService
                .getPatientMedicalHistory(patientId);

        return ApiResponse.success("Lấy lịch sử khám thành công", history);
    }
}

