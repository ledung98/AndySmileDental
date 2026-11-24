// Controller bệnh nhân dành cho Lễ tân — xem danh sách, chi tiết, khoá/mở khoá
package com.andysmiledental.api.controller.receptionist;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.PageResponse;
import com.andysmiledental.api.dto.response.admin.PatientDetailResponse;
import com.andysmiledental.api.dto.response.admin.PatientResponse;
import com.andysmiledental.api.dto.response.admin.BookingResponse;
import com.andysmiledental.api.dto.response.doctor.MedicalRecordResponse;
import com.andysmiledental.api.dto.response.invoice.InvoiceResponse;
import com.andysmiledental.api.service.interfaces.admin.IAdminBookingService;
import com.andysmiledental.api.service.interfaces.admin.IAdminPatientService;
import com.andysmiledental.api.service.interfaces.shared.IMedicalRecordService;
import com.andysmiledental.api.service.interfaces.shared.IInvoiceService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDate;

@RestController
@RequestMapping("/api/receptionist/patient-management")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('RECEPTIONIST', 'ADMIN')")
public class ReceptionistPatientController {

    private final IAdminPatientService adminPatientService;
    private final IAdminBookingService adminBookingService;
    private final IMedicalRecordService medicalRecordService;
    private final IInvoiceService invoiceService;

    // Lấy danh sách bệnh nhân có tìm kiếm và phân trang — lễ tân chỉ xem, không merge
    @GetMapping
    public ResponseEntity<ApiResponse<PageResponse<PatientResponse>>> getPatients(
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") @Min(value = 1, message = "size tối thiểu là 1") @Max(value = 100, message = "size tối đa là 100") int size
    ) {
        Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
        Page<PatientResponse> result = adminPatientService.getPatients(keyword, pageable);
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách patient thành công", PageResponse.from(result)));
    }

    // Lấy chi tiết đầy đủ bệnh nhân kèm booking gần nhất — dùng cho trang detail lễ tân
    @GetMapping("/{patientId}/detail")
    public ResponseEntity<ApiResponse<PatientDetailResponse>> getPatientDetail(@PathVariable String patientId) {
        return ResponseEntity.ok(ApiResponse.success("Lấy chi tiết patient thành công",
                adminPatientService.getPatientDetail(patientId)));
    }

    // Khoá tài khoản bệnh nhân
    @PatchMapping("/{patientId}/lock")
    public ResponseEntity<ApiResponse<Void>> lockAccount(@PathVariable String patientId) {
        adminPatientService.lockAccount(patientId);
        return ResponseEntity.ok(ApiResponse.success("Khoá tài khoản thành công"));
    }

    // Mở khoá tài khoản bệnh nhân
    @PatchMapping("/{patientId}/unlock")
    public ResponseEntity<ApiResponse<Void>> unlockAccount(@PathVariable String patientId) {
        adminPatientService.unlockAccount(patientId);
        return ResponseEntity.ok(ApiResponse.success("Mở khoá tài khoản thành công"));
    }

    // Lấy danh sách booking của bệnh nhân — dùng cho tab Lịch hẹn trang chi tiết bệnh nhân
    @GetMapping("/{patientId}/bookings")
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

    // Lấy chi tiết một booking — dùng cho trang BookingExamDetailPage
    @GetMapping("/bookings/{bookingId}")
    public ResponseEntity<ApiResponse<BookingResponse>> getBookingById(@PathVariable String bookingId) {
        return ResponseEntity.ok(ApiResponse.success("Lấy chi tiết booking thành công",
                adminBookingService.getBookingById(bookingId)));
    }

    // Lấy phiếu khám của booking — chỉ đọc
    @GetMapping("/bookings/{bookingId}/medical-record")
    public ResponseEntity<ApiResponse<MedicalRecordResponse>> getMedicalRecord(@PathVariable String bookingId) {
        return ResponseEntity.ok(ApiResponse.success("Lấy phiếu khám thành công",
                medicalRecordService.getMedicalRecordForAdmin(bookingId)));
    }

    // Lấy hóa đơn của booking — chỉ đọc
    @GetMapping("/bookings/{bookingId}/invoice")
    public ResponseEntity<ApiResponse<InvoiceResponse>> getInvoice(@PathVariable String bookingId) {
        return ResponseEntity.ok(ApiResponse.success("Lấy hóa đơn thành công",
                invoiceService.getInvoiceByBookingIdForAdmin(bookingId)));
    }
}
