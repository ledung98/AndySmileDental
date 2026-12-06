package com.andysmiledental.api.controller.public_;

import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.admin.DentalServiceResponse;
import com.andysmiledental.api.dto.response.booking.AvailableDoctorResponse;
import com.andysmiledental.api.dto.response.booking.AvailableSlotResponse;
import com.andysmiledental.api.dto.response.booking.AvailabilitySummaryResponse;
import com.andysmiledental.api.dto.response.booking.DoctorUpcomingSlotResponse;
import com.andysmiledental.api.service.interfaces.patient.IPatientBookingService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/public/booking")
@RequiredArgsConstructor
public class PublicBookingController {

    private final IPatientBookingService patientBookingService;

    /**
     * Bước 1 public: lấy danh sách dịch vụ active, không cần đăng nhập.
     */
    @GetMapping("/services")
    public ResponseEntity<ApiResponse<List<DentalServiceResponse>>> getActiveServices() {
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách dịch vụ thành công",
                patientBookingService.getActiveServices()));
    }

    /**
     * Bước 2 public: lấy bác sĩ có slot theo service + ngày, không cần đăng nhập.
     */
    @GetMapping("/doctors")
    public ResponseEntity<ApiResponse<List<AvailableDoctorResponse>>> getAvailableDoctors(
            @RequestParam Integer serviceId,
            @RequestParam String workDate) {
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách bác sĩ thành công",
                patientBookingService.getAvailableDoctors(serviceId, LocalDate.parse(workDate))));
    }

    /**
     * Bước 3 public: lấy slot còn chỗ theo service + ngày + bác sĩ, không cần đăng nhập.
     */
    @GetMapping("/slots")
    public ResponseEntity<ApiResponse<List<AvailableSlotResponse>>> getAvailableSlots(
            @RequestParam Integer serviceId,
            @RequestParam String workDate,
            @RequestParam(required = false) String doctorStaffId) {
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách slot thành công",
                patientBookingService.getAvailableSlots(serviceId, LocalDate.parse(workDate), doctorStaffId)));
    }

    /**
     * Tóm tắt lịch còn trống theo ngày trong khoảng [fromDate, toDate], không cần đăng nhập.
     * Dùng cho dải 7 ngày, lịch tháng và nút "Lịch sớm nhất". Khoảng tối đa cấu hình ở
     * app.booking.availability.max-days; fromDate trong quá khứ được đưa về hôm nay.
     */
    @GetMapping("/availability")
    public ResponseEntity<ApiResponse<AvailabilitySummaryResponse>> getAvailabilitySummary(
            @RequestParam Integer serviceId,
            @RequestParam String fromDate,
            @RequestParam String toDate,
            @RequestParam(required = false) String doctorStaffId) {
        return ResponseEntity.ok(ApiResponse.success("Lấy lịch còn trống thành công",
                patientBookingService.getAvailabilitySummary(serviceId, LocalDate.parse(fromDate),
                        LocalDate.parse(toDate), doctorStaffId)));
    }

    /**
     * Lịch khám còn chỗ của một bác sĩ trong N ngày tới (mọi dịch vụ), không cần đăng nhập.
     * Dùng cho khối "Lịch khám 7 ngày tới" ở trang bác sĩ. days mặc định 7, tối đa 14.
     */
    @GetMapping("/doctors/{doctorStaffId}/upcoming-slots")
    public ResponseEntity<ApiResponse<List<DoctorUpcomingSlotResponse>>> getDoctorUpcomingSlots(
            @PathVariable String doctorStaffId,
            @RequestParam(defaultValue = "7") int days) {
        return ResponseEntity.ok(ApiResponse.success("Lấy lịch khám của bác sĩ thành công",
                patientBookingService.getDoctorUpcomingSlots(doctorStaffId, days)));
    }

    // Không còn endpoint tạo booking cho khách vãng lai — guest booking đã bị loại khỏi nghiệp vụ.
    // Bước 4 (xác nhận đặt lịch) chỉ thực hiện qua /api/patient/bookings, yêu cầu đăng nhập.
}
