package com.andysmiledental.api.controller.doctor;

import com.andysmiledental.api.dto.request.queue.UpdateDoctorAvailabilitySignalRequest;
import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.queue.DoctorAvailabilitySignalResponse;
import com.andysmiledental.api.dto.response.queue.QueueListResponse;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.interfaces.shared.IQueueQueryService;
import com.andysmiledental.api.service.interfaces.shared.IDoctorAvailabilitySignalService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/doctor/queue")
@RequiredArgsConstructor
public class DoctorQueueController {

    private final IQueueQueryService queueQueryService;
    private final IDoctorAvailabilitySignalService availabilitySignalService;

    /** Lấy hàng chờ theo ngày của chính bác sĩ đang đăng nhập. */
    @GetMapping
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<QueueListResponse>> getQueue(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        String staffId = userDetails.getStaffId();
        if (staffId == null) {
            throw new AccessDeniedException("Tài khoản chưa được gắn với hồ sơ bác sĩ");
        }
        QueueListResponse result = queueQueryService.getDoctorQueue(staffId, date);
        return ResponseEntity.ok(ApiResponse.success("Lấy hàng chờ bác sĩ thành công", result));
    }

    /** Lấy tín hiệu số chỗ tiếp nhận hiện tại của chính bác sĩ đang đăng nhập. */
    @GetMapping("/availability-signal")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<DoctorAvailabilitySignalResponse>> getAvailabilitySignal(
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        String staffId = requireStaffId(userDetails);
        DoctorAvailabilitySignalResponse result = availabilitySignalService.getDoctorSignal(staffId);
        return ResponseEntity.ok(ApiResponse.success("Lấy tín hiệu tiếp nhận thành công", result));
    }

    /** Báo hoặc cập nhật số bệnh nhân bác sĩ có thể tiếp nhận mà không thay đổi trạng thái Booking. */
    @PutMapping("/availability-signal")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<DoctorAvailabilitySignalResponse>> updateAvailabilitySignal(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @Valid @RequestBody UpdateDoctorAvailabilitySignalRequest request
    ) {
        String staffId = requireStaffId(userDetails);
        DoctorAvailabilitySignalResponse result = availabilitySignalService.upsertDoctorSignal(
                staffId, request.getAvailableSlots());
        return ResponseEntity.ok(ApiResponse.success("Đã báo số chỗ có thể tiếp nhận", result));
    }

    /** Thu hồi tín hiệu tiếp nhận của chính bác sĩ đang đăng nhập. */
    @DeleteMapping("/availability-signal")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<Void>> clearAvailabilitySignal(
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        availabilitySignalService.clearDoctorSignal(requireStaffId(userDetails));
        return ResponseEntity.ok(ApiResponse.success("Đã thu hồi tín hiệu tiếp nhận", null));
    }

    /** Lấy staffId bắt buộc từ phiên đăng nhập để client không thể giả mạo bác sĩ khác. */
    private String requireStaffId(CustomUserDetails userDetails) {
        String staffId = userDetails.getStaffId();
        if (staffId == null) {
            throw new AccessDeniedException("Tài khoản chưa được gắn với hồ sơ bác sĩ");
        }
        return staffId;
    }
}
