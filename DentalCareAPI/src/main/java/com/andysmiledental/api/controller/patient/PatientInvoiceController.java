package com.andysmiledental.api.controller.patient;

import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.invoice.InvoiceResponse;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.interfaces.shared.IInvoiceService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/patient/invoices")
@RequiredArgsConstructor
public class PatientInvoiceController {

    private final IInvoiceService invoiceService;

    // Bệnh nhân xem invoice của booking thuộc account đang đăng nhập
    @GetMapping("/booking/{bookingId}")
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<ApiResponse<InvoiceResponse>> getInvoice(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String bookingId) {
        InvoiceResponse result = invoiceService
                .getInvoiceByBookingId(bookingId, userDetails.getAccountId(), false);
        return ResponseEntity.ok(ApiResponse.success("Lấy hóa đơn thành công", result));
    }
}
