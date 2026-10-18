package com.andysmiledental.api.controller.admin;

import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.PageResponse;
import com.andysmiledental.api.dto.response.doctor.ServiceOrderResponse;
import com.andysmiledental.api.service.interfaces.shared.IServiceOrderService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

// Trang Thu ngân — xem yêu cầu thanh toán từ bác sĩ (ServiceOrder SENT)
@RestController
@RequestMapping("/api/admin/service-orders")
@RequiredArgsConstructor
public class AdminServiceOrderController {

    private final IServiceOrderService serviceOrderService;

    // Danh sách phiếu chỉ định đang SENT (bác sĩ đã gửi, chờ thu ngân tạo hóa đơn)
    // Lọc tùy chọn theo tên bệnh nhân hoặc booking_code qua keyword
    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'RECEPTIONIST')")
    public ResponseEntity<ApiResponse<PageResponse<ServiceOrderResponse>>> getSentOrders(
            @RequestParam(required = false) String keyword,
            Pageable pageable) {
        Page<ServiceOrderResponse> page = serviceOrderService.getSentOrders(keyword, pageable);
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách yêu cầu thanh toán thành công",
                PageResponse.from(page)));
    }
}
