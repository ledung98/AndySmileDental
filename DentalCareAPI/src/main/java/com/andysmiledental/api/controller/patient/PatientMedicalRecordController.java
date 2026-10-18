package com.andysmiledental.api.controller.patient;

import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.doctor.MedicalRecordResponse;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.interfaces.patient.IPatientMedicalRecordService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/patient")
@RequiredArgsConstructor
public class PatientMedicalRecordController {

    private final IPatientMedicalRecordService patientMedicalRecordService;

    // Bệnh nhân xem phiếu khám của 1 booking — chỉ đọc, chỉ khả dụng sau khi booking DONE
    @GetMapping("/bookings/{bookingId}/medical-record")
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<ApiResponse<MedicalRecordResponse>> getMedicalRecord(
            @PathVariable String bookingId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        MedicalRecordResponse response = patientMedicalRecordService
                .getMedicalRecordByBookingId(bookingId, userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Lấy phiếu khám thành công", response));
    }
}

