package com.andysmiledental.api.controller.receptionist;

import com.andysmiledental.api.dto.request.receptionist.UnlockAccountRequest;
import com.andysmiledental.api.dto.request.receptionist.WalkInBookingRequest;
import com.andysmiledental.api.dto.request.receptionist.WalkInPatientRequest;
import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.booking.BookingResponse;
import com.andysmiledental.api.dto.response.receptionist.WalkInAvailableSlotResponse;
import com.andysmiledental.api.dto.response.receptionist.WalkInPatientSearchResult;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.interfaces.receptionist.IReceptionistService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/receptionist")
@RequiredArgsConstructor
public class ReceptionistController {

    private final IReceptionistService receptionistService;

    /**
     * Tìm kiếm bệnh nhân theo tên, SĐT hoặc mã bệnh nhân.
     * Lễ tân gọi trước khi quyết định tạo booking walk-in.
     *
     * GET /api/receptionist/patients/search?keyword=Nguyen
     */
    @GetMapping("/patients/search")
    @PreAuthorize("hasAnyRole('RECEPTIONIST', 'ADMIN')")
    public ResponseEntity<ApiResponse<List<WalkInPatientSearchResult>>> searchPatients(
            @RequestParam String keyword
    ) {
        List<WalkInPatientSearchResult> results = receptionistService.searchPatients(keyword);
        return ResponseEntity.ok(
                ApiResponse.success("Tìm kiếm bệnh nhân thành công", results)
        );
    }

    /**
     * Tạo mới bệnh nhân walk-in chưa có trong hệ thống.
     * Kết quả trả về kèm patientProfileId để dùng ngay cho bước tạo booking.
     *
     * POST /api/receptionist/patients
     */
    @PostMapping("/patients")
    @PreAuthorize("hasAnyRole('RECEPTIONIST', 'ADMIN')")
    public ResponseEntity<ApiResponse<WalkInPatientSearchResult>> createWalkInPatient(
            @RequestBody @Valid WalkInPatientRequest request
    ) {
        WalkInPatientSearchResult result = receptionistService.createWalkInPatient(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Tạo bệnh nhân walk-in thành công", result));
    }

    /**
     * Lấy danh sách slot khả dụng trong ngày cho walk-in.
     * Nới lỏng hơn patient: bao gồm cả slot confirmStatus=SELF(0).
     *
     * GET /api/receptionist/slots?workDate=2026-08-29&serviceId=1
     */
    @GetMapping("/slots")
    @PreAuthorize("hasAnyRole('RECEPTIONIST', 'ADMIN')")
    public ResponseEntity<ApiResponse<List<WalkInAvailableSlotResponse>>> getAvailableSlots(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate workDate,
            @RequestParam(required = false) Integer serviceId
    ) {
        List<WalkInAvailableSlotResponse> slots = receptionistService.getAvailableSlots(workDate, serviceId);
        return ResponseEntity.ok(
                ApiResponse.success("Lấy danh sách slot thành công", slots)
        );
    }

    /**
     * Tạo booking walk-in, set thẳng CHECKED_IN(2).
     * Lễ tân phải đã chọn patientProfileId và doctorScheduleId trước khi gọi.
     *
     * POST /api/receptionist/bookings
     */
    @PostMapping("/bookings")
    @PreAuthorize("hasAnyRole('RECEPTIONIST', 'ADMIN')")
    public ResponseEntity<ApiResponse<BookingResponse>> createWalkInBooking(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @RequestBody @Valid WalkInBookingRequest request
    ) {
        String receptionistAccountId = userDetails.getAccountId();
        BookingResponse result = receptionistService.createWalkInBooking(
                request, receptionistAccountId, idempotencyKey);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Tạo lịch walk-in thành công", result));
    }

    /**
     * Mở khóa tài khoản bị khóa do bỏ lịch liên tiếp.
     * Reset consecutive_noshow_count về 0, ghi log lý do mở khóa.
     * Lý do mở khóa là bắt buộc, không nhập thì API trả lỗi 400.
     *
     * POST /api/receptionist/accounts/{accountId}/unlock
     */
    @PostMapping("/accounts/{accountId}/unlock")
    @PreAuthorize("hasAnyRole('RECEPTIONIST', 'ADMIN')")
    public ResponseEntity<ApiResponse<Void>> unlockAccount(
            @PathVariable String accountId,
            @RequestBody @Valid UnlockAccountRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        receptionistService.unlockAccount(accountId, request, userDetails.getAccountId());
        return ResponseEntity.ok(ApiResponse.success("Mở khóa tài khoản thành công", null));
    }
}
