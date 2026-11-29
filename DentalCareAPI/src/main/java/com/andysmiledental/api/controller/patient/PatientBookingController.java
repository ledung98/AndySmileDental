package com.andysmiledental.api.controller.patient;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import com.andysmiledental.api.dto.request.booking.CancelBookingRequest;
import com.andysmiledental.api.dto.request.booking.CreateBookingRequest;
import com.andysmiledental.api.dto.request.booking.RescheduleBookingRequest;
import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.PageResponse;
import com.andysmiledental.api.dto.response.admin.DentalServiceResponse;
import com.andysmiledental.api.dto.response.booking.AvailableDoctorResponse;
import com.andysmiledental.api.dto.response.booking.AvailableSlotResponse;
import com.andysmiledental.api.dto.response.booking.BookingResponse;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.interfaces.patient.IPatientBookingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/patient")
@RequiredArgsConstructor
public class PatientBookingController {

    private final IPatientBookingService patientBookingService;

    /**
     * Bước 1: Lấy danh sách dịch vụ đang active.
     * Bệnh nhân thấy tất cả dịch vụ để chọn, kể cả CONSULTATION.
     */
    @GetMapping("/booking/services")
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<ApiResponse<List<DentalServiceResponse>>> getActiveServices() {
        List<DentalServiceResponse> services = patientBookingService.getActiveServices();
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách dịch vụ thành công", services));
    }

    /**
     * Bước 2: Lấy danh sách bác sĩ có slot khả dụng theo service và ngày.
     * FE bỏ qua bước này nếu service_type = CONSULTATION (hệ thống tự gán).
     *
     * @param serviceId ID dịch vụ
     * @param workDate  Ngày khám (yyyy-MM-dd)
     */
    @GetMapping("/booking/doctors")
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<ApiResponse<List<AvailableDoctorResponse>>> getAvailableDoctors(
            @RequestParam Integer serviceId,
            @RequestParam String workDate) {

        LocalDate date = LocalDate.parse(workDate);
        List<AvailableDoctorResponse> doctors = patientBookingService.getAvailableDoctors(serviceId, date);
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách bác sĩ thành công", doctors));
    }

    /**
     * Bước 3: Lấy danh sách slot còn chỗ theo service + ngày + bác sĩ.
     * doctorStaffId = null hoặc không truyền nghĩa là "bất kỳ bác sĩ nào".
     * Trả về số chỗ còn lại realtime.
     *
     * @param serviceId     ID dịch vụ
     * @param workDate      Ngày khám (yyyy-MM-dd)
     * @param doctorStaffId ID bác sĩ (optional, null = bất kỳ)
     */
    @GetMapping("/booking/slots")
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<ApiResponse<List<AvailableSlotResponse>>> getAvailableSlots(
            @RequestParam Integer serviceId,
            @RequestParam String workDate,
            @RequestParam(required = false) String doctorStaffId) {

        LocalDate date = LocalDate.parse(workDate);
        List<AvailableSlotResponse> slots = patientBookingService.getAvailableSlots(serviceId, date, doctorStaffId);
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách slot thành công", slots));
    }

    /**
     * Bước 4: Xác nhận đặt lịch.
     * - Validate profile ownership, active booking rule
     * - CONSULTATION: auto-assign bác sĩ ít bệnh nhân nhất
     * - Kiểm tra slot đầy tại thời điểm submit (first-come-first-served)
     * - Sinh booking_code, tăng current_slots, gửi notification
     * Trả về 201 Created kèm thông tin booking.
     */
    @PostMapping("/bookings")
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<ApiResponse<BookingResponse>> createBooking(
            @Valid @RequestBody CreateBookingRequest request,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        String accountId = userDetails.getAccountId();
        // Idempotency-Key không bắt buộc để script cũ vẫn chạy; giao diện luôn gửi để bấm lại không tạo lịch trùng
        BookingResponse response = patientBookingService.createBooking(request, accountId, idempotencyKey);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Đặt lịch thành công", response));
    }

    /**
     * Lịch sử booking: lấy danh sách booking của bệnh nhân đang đăng nhập.
     * Lọc theo status nếu có, phân trang, sắp xếp mới nhất trước.
     *
     * @param status   Lọc theo trạng thái (null = tất cả)
     * @param page     Số trang (bắt đầu từ 0)
     * @param size     Số phần tử mỗi trang
     */
    @GetMapping("/bookings")
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<ApiResponse<PageResponse<BookingResponse>>> getMyBookings(
            @RequestParam(required = false) Integer status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") @Min(value = 1, message = "size tối thiểu là 1") @Max(value = 100, message = "size tối đa là 100") int size,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        String accountId = userDetails.getAccountId();
        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<BookingResponse> result = patientBookingService.getMyBookings(accountId, status, pageable);

        return ResponseEntity.ok(ApiResponse.success(
                "Lấy lịch sử booking thành công",
                PageResponse.from(result)));
    }

    // Huỷ booking: bệnh nhân tự huỷ, bắt buộc nhập lý do
    @PatchMapping("/bookings/{bookingId}/cancel")
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<ApiResponse<Void>> cancelBooking(
            @PathVariable String bookingId,
            @Valid @RequestBody CancelBookingRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        patientBookingService.cancelBooking(bookingId, userDetails.getAccountId(), request);
        return ResponseEntity.ok(ApiResponse.success("Huỷ lịch thành công", null));
    }

    // Lấy slot khả dụng cho dời lịch: filter theo staffId và ngày do bệnh nhân chọn
    @GetMapping("/bookings/{bookingId}/reschedule-slots")
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<ApiResponse<List<AvailableSlotResponse>>> getRescheduleSlots(
            @PathVariable String bookingId,
            @RequestParam String workDate,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        List<AvailableSlotResponse> slots = patientBookingService.getRescheduleSlots(
                bookingId, userDetails.getAccountId(), LocalDate.parse(workDate));
        return ResponseEntity.ok(ApiResponse.success("Lấy slot khả dụng thành công", slots));
    }

    // Dời lịch tái khám: chỉ áp dụng cho booking có suggestedDate, ngày mới phải nằm trong ±7 ngày
    @PatchMapping("/bookings/{bookingId}/reschedule")
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<ApiResponse<BookingResponse>> rescheduleBooking(
            @PathVariable String bookingId,
            @Valid @RequestBody RescheduleBookingRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        BookingResponse response = patientBookingService.rescheduleBooking(
                bookingId, userDetails.getAccountId(), request);
        return ResponseEntity.ok(ApiResponse.success("Dời lịch tái khám thành công", response));
    }

}

