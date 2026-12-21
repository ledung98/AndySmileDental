package com.andysmiledental.api.controller.doctor;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.PageResponse;
import com.andysmiledental.api.dto.response.booking.BookingDetailResponse;
import com.andysmiledental.api.dto.response.doctor.BookingTaskResponse;
import com.andysmiledental.api.dto.response.invoice.InvoiceResponse;
import com.andysmiledental.api.dto.request.invoice.ConfirmInvoiceRequest;
import com.andysmiledental.api.dto.request.doctor.AcceptBookingRequest;
import com.andysmiledental.api.dto.request.doctor.CompleteWithoutChargeRequest;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.interfaces.doctor.IDoctorBookingService;
import com.andysmiledental.api.service.interfaces.shared.IInvoiceService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import jakarta.validation.Valid;

import java.time.LocalDate;
import java.util.Map;

@RestController
@RequestMapping("/api/doctor/bookings")
@RequiredArgsConstructor
public class DoctorBookingController {

    private final IDoctorBookingService doctorBookingService;
    private final IInvoiceService invoiceService;

    /**
     * Lấy danh sách booking task list của bác sĩ đang đăng nhập.
     * Mặc định lấy hôm nay nếu không truyền date.
     * Hỗ trợ lọc theo status (bookingStatus) và keyword (tên bệnh nhân hoặc booking_code).
     *
     * GET /api/doctor/bookings/tasks?date=2026-06-06&status=1&keyword=Nguyen&page=0&size=10
     */
    @GetMapping("/tasks")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<PageResponse<BookingTaskResponse>>> getDoctorTaskList(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) Integer status,
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") @Min(value = 1, message = "size tối thiểu là 1") @Max(value = 100, message = "size tối đa là 100") int size
    ) {
        String staffId = resolveStaffId(userDetails);
        PageResponse<BookingTaskResponse> result = doctorBookingService.getDoctorTaskList(
                staffId, date, status, keyword, page, size
        );
        return ResponseEntity.ok(
                ApiResponse.success("Lấy danh sách bệnh nhân thành công", result)
        );
    }

    /**
     * Xem chi tiết booking, bao gồm allergyNote và medicalHistory bệnh nhân.
     * Bác sĩ chỉ được xem booking thuộc lịch của chính mình.
     *
     * GET /api/doctor/bookings/{bookingId}
     */
    @GetMapping("/{bookingId}")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<BookingDetailResponse>> getBookingDetail(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String bookingId
    ) {
        String staffId = resolveStaffId(userDetails);
        BookingDetailResponse result = doctorBookingService.getBookingDetail(bookingId, staffId);
        return ResponseEntity.ok(
                ApiResponse.success("Lấy chi tiết booking thành công", result)
        );
    }

    /**
     * Tiếp nhận bệnh nhân: chỉ chuyển booking từ CHECKED_IN sang IN_PROGRESS.
     * Tiếp nhận người không đứng đầu hàng chờ thì phải gửi lý do trong body (BR-16).
     *
     * POST /api/doctor/bookings/{bookingId}/accept
     */
    @PostMapping("/{bookingId}/accept")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<BookingDetailResponse>> acceptBooking(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String bookingId,
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @RequestBody(required = false) @Valid AcceptBookingRequest request
    ) {
        String staffId = resolveStaffId(userDetails);
        BookingDetailResponse result = doctorBookingService.acceptBooking(
                bookingId, staffId, idempotencyKey, request != null ? request.getReason() : null);
        return ResponseEntity.ok(
                ApiResponse.success("Tiếp nhận bệnh nhân thành công", result)
        );
    }

    /** Chốt Invoice DRAFT theo lựa chọn thu trước hoặc thu sau của bác sĩ. */
    @PostMapping("/{bookingId}/confirm-invoice")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<InvoiceResponse>> confirmInvoice(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String bookingId,
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @Valid @RequestBody ConfirmInvoiceRequest request
    ) {
        String staffId = resolveStaffId(userDetails);
        InvoiceResponse result = invoiceService.confirmInvoice(
                bookingId, staffId, request.getCollectionFlow(), idempotencyKey);
        return ResponseEntity.ok(ApiResponse.success("Đã gửi khoản thu sang quầy", result));
    }

    /** Bác sĩ hoàn thành chuyên môn sau khi hồ sơ đạt điều kiện và Invoice hợp lệ. */
    @PostMapping("/{bookingId}/complete-visit")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<BookingDetailResponse>> completeVisit(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String bookingId,
            @RequestHeader("Idempotency-Key") String idempotencyKey) {
        BookingDetailResponse result = doctorBookingService.completeVisit(
                bookingId, resolveStaffId(userDetails), idempotencyKey);
        return ResponseEntity.ok(ApiResponse.success("Đã hoàn thành chuyên môn ca khám", result));
    }

    /** Bác sĩ xác nhận thủ công luồng cho Invoice cũ còn PENDING. */
    @PostMapping("/{bookingId}/classify-pending-invoice")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<InvoiceResponse>> classifyPendingInvoice(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String bookingId,
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @Valid @RequestBody ConfirmInvoiceRequest request) {
        InvoiceResponse result = invoiceService.classifyLegacyPendingInvoice(
                bookingId, resolveStaffId(userDetails), request.getCollectionFlow(), idempotencyKey);
        return ResponseEntity.ok(ApiResponse.success("Đã xác nhận luồng khoản thu cũ", result));
    }

    /** Hoàn tất ca không thu khi hồ sơ đã đủ dữ liệu chuyên môn tối thiểu. */
    @PostMapping("/{bookingId}/complete-without-charge")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> completeWithoutCharge(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String bookingId,
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @Valid @RequestBody CompleteWithoutChargeRequest request
    ) {
        String staffId = resolveStaffId(userDetails);
        Map<String, Object> result = doctorBookingService
                .completeWithoutCharge(bookingId, staffId, request, idempotencyKey);
        return ResponseEntity.ok(ApiResponse.success("Hoàn tất ca không thu thành công", result));
    }

    // PRIVATE HELPER

    /**
     * Lấy staffId từ CustomUserDetails, throw nếu tài khoản chưa gắn với hồ sơ bác sĩ.
     */
    private String resolveStaffId(CustomUserDetails userDetails) {
        String staffId = userDetails.getStaffId();
        if (staffId == null) {
            throw new AccessDeniedException("Tài khoản chưa được gắn với hồ sơ bác sĩ");
        }
        return staffId;
    }
}

