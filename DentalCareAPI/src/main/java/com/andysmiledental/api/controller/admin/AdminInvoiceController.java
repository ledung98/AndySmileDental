package com.andysmiledental.api.controller.admin;

import com.andysmiledental.api.dto.request.invoice.CreateInvoiceFromServiceOrderRequest;
import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.PageResponse;
import com.andysmiledental.api.dto.response.doctor.TreatmentPlanResponse;
import com.andysmiledental.api.dto.response.invoice.InvoiceResponse;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.interfaces.shared.IInvoiceService;
import com.andysmiledental.api.service.interfaces.shared.ITreatmentPlanService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.format.annotation.DateTimeFormat;
import java.time.LocalDate;

// Trang Thu ngân — cả ADMIN và RECEPTIONIST đều có quyền truy cập
@RestController
@RequestMapping("/api/admin/cashier")
@RequiredArgsConstructor
public class AdminInvoiceController {

    private final IInvoiceService invoiceService;
    private final ITreatmentPlanService treatmentPlanService;

    // Danh sách invoice đang WAITING_PAYMENT (invoice PENDING), tìm theo tên bệnh nhân/booking_code
    // date: lọc theo ngày chốt hóa đơn (createdAt); null = không lọc, mặc định FE gửi ngày hôm nay
    @GetMapping("/invoices")
    @PreAuthorize("hasAnyRole('ADMIN','RECEPTIONIST')")
    public ResponseEntity<ApiResponse<PageResponse<InvoiceResponse>>> getPendingInvoices(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            Pageable pageable) {
        Page<InvoiceResponse> result = invoiceService.getPendingInvoices(keyword, date, pageable);
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách hóa đơn chờ thu thành công",
                PageResponse.from(result)));
    }

    // Danh sách invoice đã PAID, phục vụ tab "Đã thu hôm nay" — lọc theo tên bệnh nhân/booking_code và ngày thu tiền (paidAt)
    @GetMapping("/invoices/paid")
    @PreAuthorize("hasAnyRole('ADMIN','RECEPTIONIST')")
    public ResponseEntity<ApiResponse<PageResponse<InvoiceResponse>>> getPaidInvoices(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            Pageable pageable) {
        Page<InvoiceResponse> result = invoiceService.getPaidInvoices(keyword, date, pageable);
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách hóa đơn đã thu thành công",
                PageResponse.from(result)));
    }

    // Xem chi tiết invoice theo bookingId trước khi thu tiền — Admin xem toàn quyền, không kiểm tra ownership
    @GetMapping("/invoices/booking/{bookingId}")
    @PreAuthorize("hasAnyRole('ADMIN','RECEPTIONIST')")
    public ResponseEntity<ApiResponse<InvoiceResponse>> getInvoiceByBooking(
            @PathVariable String bookingId) {
        InvoiceResponse result = invoiceService.getInvoiceByBookingIdForAdmin(bookingId);
        return ResponseEntity.ok(ApiResponse.success("Lấy hóa đơn thành công", result));
    }

    // Thu ngân tạo hóa đơn chính thức từ phiếu chỉ định bác sĩ đã gửi
    // Invoice tạo người thành PENDING ngay, ServiceOrder được đánh dấu COMPLETED
    @PostMapping("/invoices/from-service-order")
    @PreAuthorize("hasAnyRole('ADMIN','RECEPTIONIST')")
    public ResponseEntity<ApiResponse<InvoiceResponse>> createFromServiceOrder(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @Valid @RequestBody CreateInvoiceFromServiceOrderRequest request) {
        InvoiceResponse result = invoiceService.createInvoiceFromServiceOrder(request, userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Tạo hóa đơn thành công", result));
    }

    // Admin và Lễ tân xác nhận OFFLINE; Booking chuyển theo luồng bác sĩ đã chọn.
    @PatchMapping("/invoices/{invoiceId}/mark-paid")
    @PreAuthorize("hasAnyRole('ADMIN','RECEPTIONIST')")
    public ResponseEntity<ApiResponse<InvoiceResponse>> markPaid(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String invoiceId,
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @RequestParam Integer paymentMethod) {
        InvoiceResponse result = invoiceService.markPaid(
                invoiceId, paymentMethod, userDetails.getAccountId(), idempotencyKey);
        return ResponseEntity.ok(ApiResponse.success("Xác nhận thu tiền thành công", result));
    }

    // Admin và Lễ tân hủy Invoice PENDING để bác sĩ tiếp tục xử lý Booking.
    @PostMapping("/invoices/{invoiceId}/cancel")
    @PreAuthorize("hasAnyRole('ADMIN','RECEPTIONIST')")
    public ResponseEntity<ApiResponse<InvoiceResponse>> cancelPendingInvoice(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String invoiceId,
            @RequestHeader("Idempotency-Key") String idempotencyKey) {
        InvoiceResponse result = invoiceService.cancelPendingInvoice(
                invoiceId, userDetails.getAccountId(), idempotencyKey);
        return ResponseEntity.ok(ApiResponse.success("Hủy hóa đơn chờ thu thành công", result));
    }

    // Danh sách kế hoạch điều trị ACTIVE — dùng cho tab "Trả góp" của trang Thu ngân
    // Tìm theo tên bệnh nhân hoặc tên plan qua keyword
    @GetMapping("/treatment-plans")
    @PreAuthorize("hasAnyRole('ADMIN','RECEPTIONIST')")
    public ResponseEntity<ApiResponse<PageResponse<TreatmentPlanResponse>>> getActiveTreatmentPlans(
            @RequestParam(required = false) String keyword,
            Pageable pageable) {
        Page<TreatmentPlanResponse> result = treatmentPlanService.getActivePlansForCashier(keyword, pageable);
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách kế hoạch điều trị thành công",
                PageResponse.from(result)));
    }

    // Thu ngân thu kỳ PaymentSchedule độc lập, không tự hoàn thành ca khám.
    @PostMapping("/invoices/from-payment-schedule")
    @PreAuthorize("hasAnyRole('ADMIN','RECEPTIONIST')")
    public ResponseEntity<ApiResponse<InvoiceResponse>> createFromPaymentSchedule(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestParam String paymentScheduleId,
            @RequestParam Integer paymentMethod) {
        InvoiceResponse result = invoiceService.createInvoiceFromPaymentSchedule(
                paymentScheduleId, paymentMethod, userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Thu kỳ thanh toán thành công", result));
    }

    // Thu ngân xuất PDF hóa đơn sau khi thu tiền — không kiểm tra ownership bác sĩ
    @GetMapping("/invoices/{invoiceId}/export")
    @PreAuthorize("hasAnyRole('ADMIN','RECEPTIONIST')")
    public ResponseEntity<byte[]> exportInvoicePdf(@PathVariable String invoiceId) {
        byte[] pdfBytes = invoiceService.exportInvoicePdfForAdmin(invoiceId);
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "inline; filename=\"hoadon-" + invoiceId + ".pdf\"")
                .body(pdfBytes);
    }
}
