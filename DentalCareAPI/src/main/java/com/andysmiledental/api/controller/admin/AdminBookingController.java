package com.andysmiledental.api.controller.admin;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import com.andysmiledental.api.dto.request.admin.CancelBookingByAdminRequest;
import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.admin.BookingResponse;
import com.andysmiledental.api.dto.response.doctor.MedicalRecordResponse;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.interfaces.admin.IAdminBookingService;
import com.andysmiledental.api.service.interfaces.shared.IMedicalRecordService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDate;
@RestController
@RequestMapping("/api/admin/bookings")
@RequiredArgsConstructor
public class AdminBookingController {
    private final IAdminBookingService adminBookingService;
    private final IMedicalRecordService medicalRecordService;
    // Lấy danh sách booking toàn hệ thống với filter
    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Page<BookingResponse>>> getAllBookings(
            @RequestParam(required = false) Integer status,
            @RequestParam(required = false) String bookingCode,
            @RequestParam(required = false) String patientName,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate workDate,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") @Min(value = 1, message = "size tối thiểu là 1") @Max(value = 100, message = "size tối đa là 100") int size
    ) {
        Pageable pageable = PageRequest.of(page, size);
        Page<BookingResponse> result = adminBookingService.getAllBookings(status, bookingCode, patientName, workDate, pageable);
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách booking thành công", result));
    }
    // Lấy chi tiết một booking
    @GetMapping("/{bookingId}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<BookingResponse>> getBookingById(@PathVariable String bookingId) {
        return ResponseEntity.ok(ApiResponse.success("Lấy chi tiết booking thành công",
                adminBookingService.getBookingById(bookingId)));
    }
    // Admin huỷ booking — bắt buộc nhập lý do, không tăng cancel_count
    @PatchMapping("/{bookingId}/cancel")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> cancelBooking(
            @PathVariable String bookingId,
            @Valid @RequestBody CancelBookingByAdminRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        adminBookingService.cancelBooking(bookingId, request, userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Huỷ booking thành công", null));
    }
    // Admin xem phiếu khám của một booking, không kiểm tra ownership
    @GetMapping("/{bookingId}/medical-record")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<MedicalRecordResponse>> getMedicalRecord(
            @PathVariable String bookingId
    ) {
        MedicalRecordResponse result = medicalRecordService.getMedicalRecordForAdmin(bookingId);
        return ResponseEntity.ok(ApiResponse.success("Lấy phiếu khám thành công", result));
    }

    // Lấy danh sách booking của bệnh nhân theo patientId với filter đầy đủ — dùng cho tab Lịch hẹn trang chi tiết bệnh nhân
    @GetMapping("/patient/{patientId}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Page<BookingResponse>>> getBookingsByPatient(
            @PathVariable String patientId,
            @RequestParam(required = false) Integer status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "15") @Min(value = 1, message = "size tối thiểu là 1") @Max(value = 100, message = "size tối đa là 100") int size
    ) {
        Pageable pageable = PageRequest.of(page, size);
        Page<BookingResponse> result = adminBookingService.getBookingsByPatient(patientId, status, fromDate, toDate, pageable);
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách booking bệnh nhân thành công", result));
    }

    // Lấy danh sách booking của bác sĩ theo khoảng ngày — dùng cho tab Lịch hẹn trang chi tiết bác sĩ
    @GetMapping("/doctor/{staffId}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Page<BookingResponse>>> getBookingsByDoctor(
            @PathVariable String staffId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(required = false) Integer status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "15") @Min(value = 1, message = "size tối thiểu là 1") @Max(value = 100, message = "size tối đa là 100") int size
    ) {
        Pageable pageable = PageRequest.of(page, size);
        Page<BookingResponse> result = adminBookingService.getBookingsByDoctor(staffId, fromDate, toDate, status, pageable);
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách booking bác sĩ thành công", result));
    }
}
