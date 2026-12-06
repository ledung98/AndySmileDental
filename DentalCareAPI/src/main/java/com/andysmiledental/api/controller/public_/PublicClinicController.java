package com.andysmiledental.api.controller.public_;

import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.admin.StaffResponse;
import com.andysmiledental.api.dto.response.clinic.ClinicInfoResponse;
import com.andysmiledental.api.service.interfaces.shared.IPublicClinicService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Controller public cho landing page — không yêu cầu đăng nhập.
 * Tách riêng khỏi PublicBookingController vì đây là nội dung giới thiệu phòng khám,
 * không thuộc luồng đặt lịch.
 */
@RestController
@RequestMapping("/api/public/clinic")
@RequiredArgsConstructor
public class PublicClinicController {

    private final IPublicClinicService publicClinicService;

    /**
     * Landing page: lấy danh sách bác sĩ active để hiển thị mục "Hồ sơ bác sĩ và bằng chứng y khoa".
     * Trả về toàn bộ bác sĩ active, FE tự cắt số lượng hiển thị.
     */
    @GetMapping("/doctors")
    public ResponseEntity<ApiResponse<List<StaffResponse>>> getFeaturedDoctors() {
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách bác sĩ thành công",
                publicClinicService.getFeaturedDoctors()));
    }

    /**
     * Trang tiểu sử bác sĩ công khai (B58/B59): lấy chi tiết 1 bác sĩ theo profileSlug, kèm gallery ảnh bằng cấp.
     * URL tự động dạng /doctors/bs-nguyen-van-an — không lộ staffId nội bộ ra ngoài.
     */
    @GetMapping("/doctors/{slug}")
    public ResponseEntity<ApiResponse<StaffResponse>> getDoctorBySlug(@PathVariable String slug) {
        return ResponseEntity.ok(ApiResponse.success("Lấy thông tin bác sĩ thành công",
                publicClinicService.getDoctorBySlug(slug)));
    }

    /**
     * Trang giới thiệu: hotline, email, địa chỉ, giờ làm, link bản đồ của phòng khám.
     * Chỉ đọc các key clinic_* trong danh sách cho phép của system_config, Admin sửa ở trang Cấu hình hệ thống.
     */
    @GetMapping("/info")
    public ResponseEntity<ApiResponse<ClinicInfoResponse>> getClinicInfo() {
        return ResponseEntity.ok(ApiResponse.success("Lấy thông tin phòng khám thành công",
                publicClinicService.getClinicInfo()));
    }
}
