package com.andysmiledental.api.controller.doctor;

import com.andysmiledental.api.dto.request.doctor.ToothRecordRequest;
import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.doctor.DentalChartResponse;
import com.andysmiledental.api.dto.response.doctor.ToothRecordResponse;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.interfaces.doctor.IToothRecordService;
import com.andysmiledental.api.service.interfaces.patient.IPatientMedicalRecordService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequiredArgsConstructor
public class DoctorDentalChartController {

    private final IToothRecordService toothRecordService;
    private final IPatientMedicalRecordService patientMedicalRecordService;

    /* Bác sĩ lưu sơ đồ răng cho 1 phiếu khám */
    @PutMapping("/api/doctor/medical-records/{medicalRecordId}/dental-chart")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<DentalChartResponse>> saveChart(
            @PathVariable String medicalRecordId,
            @RequestBody ToothRecordRequest request) {
        DentalChartResponse response = toothRecordService.saveChart(medicalRecordId, request);
        return ResponseEntity.ok(ApiResponse.success("Lưu sơ đồ răng thành công", response));
    }

    /* Bác sĩ lấy sơ đồ răng của 1 phiếu khám */
    @GetMapping("/api/doctor/medical-records/{medicalRecordId}/dental-chart")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<DentalChartResponse>> getChart(
            @PathVariable String medicalRecordId) {
        DentalChartResponse response = toothRecordService.getChartByMedicalRecord(medicalRecordId);
        return ResponseEntity.ok(ApiResponse.success("Lấy sơ đồ răng thành công", response));
    }

    /* Bệnh nhân xem sơ đồ răng của phiếu khám (readonly) */
    @GetMapping("/api/patient/medical-records/{medicalRecordId}/dental-chart")
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<ApiResponse<DentalChartResponse>> getChartForPatient(
            @PathVariable String medicalRecordId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        patientMedicalRecordService.validateMedicalRecordAccess(medicalRecordId, userDetails.getAccountId());
        DentalChartResponse response = toothRecordService.getChartByMedicalRecord(medicalRecordId);
        return ResponseEntity.ok(ApiResponse.success("Lấy sơ đồ răng thành công", response));
    }

    /* Bác sĩ xem lịch sử tình trạng răng của bệnh nhân qua nhiều buổi khám */
    @GetMapping("/api/doctor/patients/{patientProfileId}/dental-history")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<Map<Short, List<ToothRecordResponse>>>> getDentalHistory(
            @PathVariable String patientProfileId) {
        Map<Short, List<ToothRecordResponse>> history = toothRecordService.getHistoryByPatient(patientProfileId);
        return ResponseEntity.ok(ApiResponse.success("Lấy lịch sử răng thành công", history));
    }
}
