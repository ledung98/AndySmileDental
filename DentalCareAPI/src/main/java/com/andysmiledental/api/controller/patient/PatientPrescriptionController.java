package com.andysmiledental.api.controller.patient;

import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.prescription.PrescriptionResponse;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.PrescriptionService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/patient/bookings/{bookingId}/prescription")
@RequiredArgsConstructor
public class PatientPrescriptionController {
    private final PrescriptionService prescriptionService;

    // Bệnh nhân xem đơn của hồ sơ thuộc tài khoản mình.
    @GetMapping
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<ApiResponse<PrescriptionResponse>> get(
            @PathVariable String bookingId, @AuthenticationPrincipal CustomUserDetails user) {
        return ResponseEntity.ok(ApiResponse.success("Lấy đơn thuốc thành công",
                prescriptionService.getForPatient(bookingId, user.getAccountId())));
    }

    // Kiểm tra quyền bệnh nhân trước khi trả tờ đơn PDF.
    @GetMapping("/pdf")
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<byte[]> pdf(@PathVariable String bookingId,
                                       @AuthenticationPrincipal CustomUserDetails user) {
        PrescriptionResponse prescription = prescriptionService.getForPatient(bookingId, user.getAccountId());
        if (prescription == null) throw new NotFoundException("Ca khám chưa có đơn thuốc");
        byte[] bytes = prescriptionService.pdfForPatient(bookingId, user.getAccountId());
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"don-thuoc-" + prescription.bookingCode() + ".pdf\"")
                .body(bytes);
    }
}
