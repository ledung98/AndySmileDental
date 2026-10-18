package com.andysmiledental.api.controller.doctor;

import com.andysmiledental.api.dto.request.invoice.AddInvoiceItemRequest;
import com.andysmiledental.api.dto.request.invoice.CreateDraftInvoiceRequest;
import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.invoice.InvoiceResponse;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.interfaces.shared.IInvoiceService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/doctor/invoices")
@RequiredArgsConstructor
public class DoctorInvoiceController {

    private final IInvoiceService invoiceService;

    // Xem invoice chính của booking (không phải cọc)
    @GetMapping("/booking/{bookingId}")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<InvoiceResponse>> getInvoice(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String bookingId) {
        InvoiceResponse result = invoiceService
                .getInvoiceByBookingId(bookingId, resolveStaffId(userDetails), true);
        return ResponseEntity.ok(ApiResponse.success("Lấy hóa đơn thành công", result));
    }

    /* Đã ẩn theo Sprint 1.3 Bước 6 BE: bác sĩ không còn tạo Invoice DRAFT trực tiếp.
     * Luồng mới: bác sĩ tạo ServiceOrder, thu ngân đọc và lập Invoice chính thức.
     * Giữ lại IInvoiceService.createDraft/addItem/removeItem/confirmInvoice trong service
     * phòng trường hợp nội bộ cần dùng, nhưng không expose endpoint ra ngoài.
     *
     * Các endpoint đã ẩn:
     *   POST  /api/doctor/invoices/booking/{bookingId}/draft
     *   POST  /api/doctor/invoices/{invoiceId}/items
     *   DELETE /api/doctor/invoices/{invoiceId}/items/{itemId}
     *   PATCH /api/doctor/invoices/{invoiceId}/confirm
     */

    // Xuất phiếu khám (PDF) sau khi hóa đơn đã chốt — chỉ xuất file, không đổi trạng thái booking/invoice
    @GetMapping("/booking/{bookingId}/export/medical-record")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<byte[]> exportMedicalRecordPdf(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String bookingId) {
        byte[] pdfBytes = invoiceService.exportMedicalRecordPdf(bookingId, resolveStaffId(userDetails));
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        buildAttachmentHeader("phieu-kham-" + bookingId + ".pdf"))
                .body(pdfBytes);
    }

    // Xuất hóa đơn tạm tính (PDF) sau khi hóa đơn đã chốt (PENDING trở lên) — chưa phải biên nhận đã thu tiền
    @GetMapping("/{invoiceId}/export/invoice")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<byte[]> exportInvoicePdf(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String invoiceId) {
        byte[] pdfBytes = invoiceService.exportInvoicePdf(invoiceId, resolveStaffId(userDetails));
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        buildAttachmentHeader("hoa-don-" + invoiceId + ".pdf"))
                .body(pdfBytes);
    }

    // Dựng header Content-Disposition dạng attachment, dùng chung cho 2 endpoint xuất PDF
    private String buildAttachmentHeader(String filename) {
        return ContentDisposition.attachment().filename(filename).build().toString();
    }

    private String resolveStaffId(CustomUserDetails userDetails) {
        String staffId = userDetails.getStaffId();
        if (staffId == null) throw new AccessDeniedException("Tài khoản chưa gắn hồ sơ bác sĩ");
        return staffId;
    }
}

