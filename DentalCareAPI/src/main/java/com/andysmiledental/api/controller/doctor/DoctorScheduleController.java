package com.andysmiledental.api.controller.doctor;

import com.andysmiledental.api.dto.request.schedule.CreateBatchDoctorScheduleRequest;
import com.andysmiledental.api.dto.request.schedule.CreateDoctorScheduleRequest;
import com.andysmiledental.api.dto.request.schedule.UpdateDoctorScheduleRequest;
import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.doctor.BatchScheduleResult;
import com.andysmiledental.api.dto.response.doctor.DoctorScheduleResponse;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.interfaces.doctor.IDoctorScheduleService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/doctor/schedules")
@RequiredArgsConstructor
public class DoctorScheduleController {

    private final IDoctorScheduleService scheduleService;

    // Bác sĩ tạo slot lịch mới
    @PostMapping
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<DoctorScheduleResponse>> create(
            @Valid @RequestBody CreateDoctorScheduleRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        DoctorScheduleResponse response = scheduleService.createSchedule(request, userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Tạo lịch thành công, chờ Admin duyệt", response));
    }

    // Bác sĩ sửa slot lịch
    @PutMapping("/{scheduleId}")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<DoctorScheduleResponse>> update(
            @PathVariable String scheduleId,
            @Valid @RequestBody UpdateDoctorScheduleRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        DoctorScheduleResponse response = scheduleService.updateSchedule(scheduleId, request, userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Cập nhật lịch thành công", response));
    }

    // Bác sĩ xoá slot lịch
    @DeleteMapping("/{scheduleId}")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<Void>> delete(
            @PathVariable String scheduleId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        scheduleService.deleteSchedule(scheduleId, userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Xoá lịch thành công", null));
    }

    // Bác sĩ khoá slot
    @PatchMapping("/{scheduleId}/lock")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<DoctorScheduleResponse>> lock(
            @PathVariable String scheduleId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        DoctorScheduleResponse response = scheduleService.lockSchedule(scheduleId, userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Khoá slot thành công", response));
    }

    // Bác sĩ tạo nhiều slot cho nhiều ngày cùng lúc
    @PostMapping("/batch")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<BatchScheduleResult>> createBatch(
            @Valid @RequestBody CreateBatchDoctorScheduleRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        BatchScheduleResult result = scheduleService.createBatchSchedule(request, userDetails.getAccountId());
        String message = "Tạo được " + result.getCreated().size() + " slot";
        if (!result.getSkipped().isEmpty()) {
            message += ", bỏ qua " + result.getSkipped().size() + " slot bị trùng giờ";
        }
        return ResponseEntity.ok(ApiResponse.success(message, result));
    }

    // Bác sĩ xem lịch của mình theo tháng
    @GetMapping("/my")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<List<DoctorScheduleResponse>>> getMySchedule(
            @RequestParam int year,
            @RequestParam int month,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        List<DoctorScheduleResponse> list = scheduleService.getMyScheduleByMonth(year, month, userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Lấy lịch thành công", list));
    }
}

