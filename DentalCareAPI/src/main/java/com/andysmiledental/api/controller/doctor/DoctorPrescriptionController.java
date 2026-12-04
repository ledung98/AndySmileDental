package com.andysmiledental.api.controller.doctor;

import com.andysmiledental.api.dto.request.prescription.PrescriptionRequest;
import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.prescription.PrescriptionResponse;
import com.andysmiledental.api.dto.response.prescription.RecentPrescriptionResponse;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.PrescriptionService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/doctor")
@RequiredArgsConstructor
public class DoctorPrescriptionController {
    private final PrescriptionService prescriptionService;

    // Bác sĩ xem đơn đã kê cho ca của mình, chưa có đơn trả data null.
    @GetMapping("/bookings/{bookingId}/prescription")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<PrescriptionResponse>> get(
            @PathVariable String bookingId, @AuthenticationPrincipal CustomUserDetails user) {
        return ResponseEntity.ok(ApiResponse.success("Lấy đơn thuốc thành công",
                prescriptionService.getForDoctor(bookingId, user.getStaffId())));
    }

    // Lưu cả đơn và trả token updatedAt để lần sửa tiếp theo dùng lại.
    @PutMapping("/bookings/{bookingId}/prescription")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<PrescriptionResponse>> save(
            @PathVariable String bookingId, @AuthenticationPrincipal CustomUserDetails user,
            @RequestBody PrescriptionRequest request) {
        return ResponseEntity.ok(ApiResponse.success("Lưu đơn thuốc thành công",
                prescriptionService.save(bookingId, user.getStaffId(), request)));
    }

    // Xóa đơn chỉ khi token của màn hình còn là bản mới nhất.
    @DeleteMapping("/bookings/{bookingId}/prescription")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<Void>> delete(
            @PathVariable String bookingId, @AuthenticationPrincipal CustomUserDetails user,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime updatedAt) {
        if (updatedAt == null) throw new BadRequestException("Cần gửi thời điểm cập nhật của đơn thuốc");
        prescriptionService.delete(bookingId, user.getStaffId(), updatedAt);
        return ResponseEntity.ok(ApiResponse.success("Đã bỏ đơn thuốc"));
    }

    // Gợi ý tên thuốc bác sĩ đã từng nhập.
    @GetMapping("/prescriptions/medicine-names")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<List<String>>> medicineNames(@RequestParam(required = false) String q) {
        return ResponseEntity.ok(ApiResponse.success("Lấy gợi ý tên thuốc thành công",
                prescriptionService.medicineNames(q)));
    }

    // Cung cấp năm đơn gần nhất của bác sĩ để chép vào form.
    @GetMapping("/prescriptions/recent")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<List<RecentPrescriptionResponse>>> recent(
            @AuthenticationPrincipal CustomUserDetails user) {
        return ResponseEntity.ok(ApiResponse.success("Lấy đơn thuốc gần đây thành công",
                prescriptionService.recent(user.getStaffId())));
    }
}
