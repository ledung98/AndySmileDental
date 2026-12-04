package com.andysmiledental.api.controller.receptionist;

import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.prescription.PrescriptionResponse;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.service.PrescriptionService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/receptionist/bookings/{bookingId}/prescription")
@RequiredArgsConstructor
public class ReceptionistPrescriptionController {
    private final PrescriptionService prescriptionService;

    // Lễ tân xem đơn để quyết định có thể in hay không.
    @GetMapping
    @PreAuthorize("hasAnyRole('RECEPTIONIST', 'ADMIN')")
    public ResponseEntity<ApiResponse<PrescriptionResponse>> get(@PathVariable String bookingId) {
        return ResponseEntity.ok(ApiResponse.success("Lấy đơn thuốc thành công",
                prescriptionService.getForReceptionist(bookingId)));
    }

    // Trả PDF A5 cùng tên file chứa mã lịch hẹn.
    @GetMapping("/pdf")
    @PreAuthorize("hasAnyRole('RECEPTIONIST', 'ADMIN')")
    public ResponseEntity<byte[]> pdf(@PathVariable String bookingId) {
        PrescriptionResponse prescription = prescriptionService.getForReceptionist(bookingId);
        if (prescription == null) throw new NotFoundException("Ca khám chưa có đơn thuốc");
        byte[] bytes = prescriptionService.pdfForReceptionist(bookingId);
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"don-thuoc-" + prescription.bookingCode() + ".pdf\"")
                .body(bytes);
    }
}
