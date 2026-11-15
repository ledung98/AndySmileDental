package com.andysmiledental.api.controller.doctor;

import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.PageResponse;
import com.andysmiledental.api.dto.response.booking.BookingDetailResponse;
import com.andysmiledental.api.dto.response.doctor.BookingTaskResponse;
import com.andysmiledental.api.dto.request.doctor.CompleteWithoutChargeRequest;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.interfaces.doctor.IDoctorBookingService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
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
            @RequestParam(defaultValue = "20") int size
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
     * Tiếp nhận bệnh nhân: chuyển booking từ CONFIRMED hoặc CHECKED_IN sang IN_PROGRESS.
     *
     * PATCH /api/doctor/bookings/{bookingId}/accept
     */
    @PatchMapping("/{bookingId}/accept")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<BookingDetailResponse>> acceptBooking(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String bookingId
    ) {
        String staffId = resolveStaffId(userDetails);
        BookingDetailResponse result = doctorBookingService.acceptBooking(bookingId, staffId);
        return ResponseEntity.ok(
                ApiResponse.success("Tiếp nhận bệnh nhân thành công", result)
        );
    }

    /**
     * Hoàn thành khám: chuyển booking IN_PROGRESS sang DONE.
     * Nếu chưa có MedicalRecord và force=false → trả HTTP 409 kèm requiresConfirmation=true.
     * FE nhận 409 thì hiển thị dialog "Chưa có phiếu khám, vẫn tiếp tục?".
     * Nếu bác sĩ xác nhận → FE gọi lại với force=true để DONE luôn.
     * Sau khi DONE, bệnh nhân nhận notification in-app.
     *
     * PATCH /api/doctor/bookings/{bookingId}/complete?force=false
     */
    @PatchMapping("/{bookingId}/complete")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> completeBooking(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String bookingId,
            @RequestParam(defaultValue = "false") boolean force
    ) {
        String staffId = resolveStaffId(userDetails);
        Map<String, Object> result = doctorBookingService.completeBooking(bookingId, staffId, force);

        // Nếu service trả về requiresConfirmation=true → trả HTTP 409 cho FE biết cần dialog
        if (Boolean.TRUE.equals(result.get("requiresConfirmation"))) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(ApiResponse.fail("Chưa có phiếu khám. Xác nhận để tiếp tục hoàn thành?"));
        }

        return ResponseEntity.ok(
                ApiResponse.success("Hoàn thành khám thành công", result)
        );
    }

    /** Hoàn tất ca không thu khi hồ sơ đã đủ dữ liệu chuyên môn tối thiểu. */
    @PatchMapping("/{bookingId}/complete-without-charge")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> completeWithoutCharge(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String bookingId,
            @Valid @RequestBody CompleteWithoutChargeRequest request
    ) {
        String staffId = resolveStaffId(userDetails);
        Map<String, Object> result = doctorBookingService
                .completeWithoutCharge(bookingId, staffId, request);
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

