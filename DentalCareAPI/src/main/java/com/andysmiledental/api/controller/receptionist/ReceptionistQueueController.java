package com.andysmiledental.api.controller.receptionist;

import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.queue.QueueListResponse;
import com.andysmiledental.api.dto.response.queue.DoctorAvailabilitySignalResponse;
import com.andysmiledental.api.dto.request.queue.UpdateQueuePriorityRequest;
import com.andysmiledental.api.dto.response.queue.QueuePriorityResponse;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.impl.shared.QueueCommandService;
import jakarta.validation.Valid;
import com.andysmiledental.api.service.interfaces.shared.IQueueQueryService;
import com.andysmiledental.api.service.interfaces.shared.IDoctorAvailabilitySignalService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.security.core.annotation.AuthenticationPrincipal;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/receptionist/queue")
@RequiredArgsConstructor
public class ReceptionistQueueController {

    private final IQueueQueryService queueQueryService;
    private final QueueCommandService queueCommandService;
    private final IDoctorAvailabilitySignalService availabilitySignalService;

    /** Lấy hàng chờ theo ngày và bác sĩ tùy chọn cho lễ tân hoặc quản trị viên. */
    @GetMapping
    @PreAuthorize("hasAnyRole('RECEPTIONIST', 'ADMIN')")
    public ResponseEntity<ApiResponse<QueueListResponse>> getQueue(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) String doctorStaffId
    ) {
        QueueListResponse result = queueQueryService.getReceptionistQueue(date, doctorStaffId);
        return ResponseEntity.ok(ApiResponse.success("Lấy hàng chờ lễ tân thành công", result));
    }

    /** Đặt hoặc gỡ ưu tiên cho bệnh nhân đang chờ, dành cho lễ tân và quản trị viên. */
    @PatchMapping("/{queueEntryId}/priority")
    @PreAuthorize("hasAnyRole('RECEPTIONIST', 'ADMIN')")
    public ResponseEntity<ApiResponse<QueuePriorityResponse>> updatePriority(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String queueEntryId,
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @Valid @RequestBody UpdateQueuePriorityRequest request
    ) {
        QueuePriorityResponse result = queueCommandService.updatePriority(
                queueEntryId, request, userDetails.getAccountId(), idempotencyKey);
        return ResponseEntity.ok(ApiResponse.success(
                request.getPriority() ? "Đã đặt ưu tiên cho bệnh nhân" : "Đã gỡ ưu tiên của bệnh nhân",
                result));
    }

    /** Lấy các tín hiệu bác sĩ có thể tiếp nhận thêm trong ngày hiện tại. */
    @GetMapping("/availability-signals")
    @PreAuthorize("hasAnyRole('RECEPTIONIST', 'ADMIN')")
    public ResponseEntity<ApiResponse<List<DoctorAvailabilitySignalResponse>>> getAvailabilitySignals() {
        return ResponseEntity.ok(ApiResponse.success(
                "Lấy tín hiệu bác sĩ có thể tiếp nhận thành công",
                availabilitySignalService.getReceptionistSignals()));
    }

    /** Hạ đúng tín hiệu lễ tân đã sắp xếp xong và không nhận staffId từ client. */
    @DeleteMapping("/availability-signals/{signalId}")
    @PreAuthorize("hasAnyRole('RECEPTIONIST', 'ADMIN')")
    public ResponseEntity<ApiResponse<Void>> acknowledgeAvailabilitySignal(
            @PathVariable String signalId,
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        availabilitySignalService.acknowledgeSignal(signalId, userDetails.getStaffId());
        return ResponseEntity.ok(ApiResponse.success("Đã xác nhận sắp xếp đủ bệnh nhân", null));
    }
}
