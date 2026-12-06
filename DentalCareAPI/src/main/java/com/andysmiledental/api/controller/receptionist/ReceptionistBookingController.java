package com.andysmiledental.api.controller.receptionist;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import com.andysmiledental.api.dto.request.receptionist.EmergencyRescheduleRequest;
import com.andysmiledental.api.dto.request.receptionist.CancelAfterCheckInRequest;
import com.andysmiledental.api.dto.request.receptionist.TransferDoctorRequest;
import com.andysmiledental.api.dto.request.receptionist.LateRescheduleRequest;
import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.PageResponse;
import com.andysmiledental.api.dto.response.booking.AvailableSlotResponse;
import com.andysmiledental.api.dto.response.booking.BookingDetailResponse;
import com.andysmiledental.api.dto.response.doctor.BookingTaskResponse;
import com.andysmiledental.api.dto.response.receptionist.RescheduleBoardResponse;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.interfaces.receptionist.IReceptionistBookingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/receptionist/bookings")
@RequiredArgsConstructor
public class ReceptionistBookingController {

    private final IReceptionistBookingService receptionistBookingService;

    /** Hiển thị lịch trong ngày và gợi ý khung cho booking đến trễ. */
    @GetMapping("/{bookingId}/reschedule-board")
    @PreAuthorize("hasAnyRole('RECEPTIONIST', 'ADMIN')")
    public ResponseEntity<ApiResponse<RescheduleBoardResponse>> getRescheduleBoard(
            @PathVariable String bookingId) {
        return ResponseEntity.ok(ApiResponse.success("Lấy lịch dời khám thành công",
                receptionistBookingService.getRescheduleBoard(bookingId)));
    }

    /** Dời booking trễ sang khung đã chọn và xác nhận bệnh nhân đến quầy. */
    @PostMapping("/{bookingId}/late-reschedule")
    @PreAuthorize("hasAnyRole('RECEPTIONIST', 'ADMIN')")
    public ResponseEntity<ApiResponse<BookingDetailResponse>> lateReschedule(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String bookingId,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @Valid @RequestBody LateRescheduleRequest request) {
        return ResponseEntity.ok(ApiResponse.success("Dời lịch và xác nhận đến thành công",
                receptionistBookingService.lateReschedule(bookingId, request,
                        userDetails.getAccountId(), idempotencyKey)));
    }

    /**
     * Lấy danh sách booking theo ngày cho màn hình check-in của lễ tân.
     * Mặc định hôm nay nếu không truyền date.
     * Hỗ trợ lọc theo keyword (tên bệnh nhân hoặc booking_code) và status.
     *
     * GET /api/receptionist/bookings/today?date=2026-07-09&keyword=Nguyen&status=1&page=0&size=20
     */
    @GetMapping("/today")
    @PreAuthorize("hasAnyRole('RECEPTIONIST', 'ADMIN')")
    public ResponseEntity<ApiResponse<PageResponse<BookingTaskResponse>>> getTodayBookings(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Integer status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") @Min(value = 1, message = "size tối thiểu là 1") @Max(value = 100, message = "size tối đa là 100") int size
    ) {
        PageResponse<BookingTaskResponse> result = receptionistBookingService.getTodayBookings(
                date, keyword, status, page, size
        );
        return ResponseEntity.ok(
                ApiResponse.success("Lấy danh sách booking thành công", result)
        );
    }

    /**
     * Lễ tân check-in bệnh nhân: chuyển booking BOOKED(1) sang CHECKED_IN(2).
     * Ghi nhận accountId của lễ tân vào lịch sử trạng thái.
     *
     * POST /api/receptionist/bookings/{bookingId}/check-in
     */
    @PostMapping("/{bookingId}/check-in")
    @PreAuthorize("hasAnyRole('RECEPTIONIST', 'ADMIN')")
    public ResponseEntity<ApiResponse<BookingDetailResponse>> checkIn(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String bookingId,
            @RequestHeader("Idempotency-Key") String idempotencyKey
    ) {
        String accountId = userDetails.getAccountId();
        BookingDetailResponse result = receptionistBookingService.checkIn(
                bookingId, accountId, idempotencyKey);
        return ResponseEntity.ok(
                ApiResponse.success("Check-in bệnh nhân thành công", result)
        );
    }

    /** Đưa bệnh nhân đã check-in ra khỏi hàng đợi khi họ rời phòng khám trước lượt khám. */
    @PostMapping("/{bookingId}/cancel-after-check-in")
    @PreAuthorize("hasAnyRole('RECEPTIONIST', 'ADMIN')")
    public ResponseEntity<ApiResponse<BookingDetailResponse>> cancelAfterCheckIn(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String bookingId,
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @Valid @RequestBody CancelAfterCheckInRequest request
    ) {
        BookingDetailResponse result = receptionistBookingService.cancelAfterCheckIn(
                bookingId, request, userDetails.getAccountId(), idempotencyKey);
        return ResponseEntity.ok(ApiResponse.success("Đã đưa bệnh nhân ra khỏi hàng đợi", result));
    }

    /** Chuyển booking sang bác sĩ khác với xác nhận bệnh nhân và idempotency bắt buộc. */
    @PostMapping("/{bookingId}/transfer-doctor")
    @PreAuthorize("hasAnyRole('RECEPTIONIST', 'ADMIN')")
    public ResponseEntity<ApiResponse<BookingDetailResponse>> transferDoctor(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String bookingId,
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @Valid @RequestBody TransferDoctorRequest request
    ) {
        BookingDetailResponse result = receptionistBookingService.transferDoctor(
                bookingId, request, userDetails.getAccountId(), idempotencyKey);
        return ResponseEntity.ok(ApiResponse.success("Chuyển bác sĩ thành công", result));
    }

    /**
     * Lấy danh sách slot còn chỗ cùng ngày cùng bác sĩ cho modal chọn slot khi dời lịch khẩn cấp.
     * Chỉ trả slot khác slot hiện tại của booking.
     *
     * GET /api/receptionist/bookings/{bookingId}/available-slots-today
     */
    @GetMapping("/{bookingId}/available-slots-today")
    @PreAuthorize("hasAnyRole('RECEPTIONIST', 'ADMIN')")
    public ResponseEntity<ApiResponse<List<AvailableSlotResponse>>> getAvailableSlotsToday(
            @PathVariable String bookingId
    ) {
        List<AvailableSlotResponse> result = receptionistBookingService.getAvailableSlotsToday(bookingId);
        return ResponseEntity.ok(
                ApiResponse.success("Lấy danh sách slot khả dụng thành công", result)
        );
    }

    /**
     * Lễ tân dời lịch khẩn cấp: chuyển booking sang slot mới cùng ngày cùng bác sĩ.
     * Booking phải đang CHECKED_IN(2) hoặc IN_PROGRESS(3).
     *
     * PATCH /api/receptionist/bookings/{bookingId}/emergency-reschedule
     */
    @PatchMapping("/{bookingId}/emergency-reschedule")
    @PreAuthorize("hasAnyRole('RECEPTIONIST', 'ADMIN')")
    public ResponseEntity<ApiResponse<BookingDetailResponse>> emergencyReschedule(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String bookingId,
            @Valid @RequestBody EmergencyRescheduleRequest request
    ) {
        String accountId = userDetails.getAccountId();
        BookingDetailResponse result = receptionistBookingService.emergencyReschedule(bookingId, request, accountId);
        return ResponseEntity.ok(
                ApiResponse.success("Dời lịch khẩn cấp thành công", result)
        );
    }
}
