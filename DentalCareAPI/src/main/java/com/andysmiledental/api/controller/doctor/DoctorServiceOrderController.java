package com.andysmiledental.api.controller.doctor;

import com.andysmiledental.api.dto.request.doctor.AddServiceOrderItemRequest;
import com.andysmiledental.api.dto.request.doctor.CreateServiceOrderRequest;
import com.andysmiledental.api.dto.request.invoice.ConfirmInvoiceRequest;
import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.doctor.ServiceOrderResponse;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.interfaces.shared.IServiceOrderService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/doctor/service-orders")
@RequiredArgsConstructor
public class DoctorServiceOrderController {

    private final IServiceOrderService serviceOrderService;

    // Lấy phiếu chỉ định đang hoạt động (DRAFT hoặc SENT) của một booking
    @GetMapping("/booking/{bookingId}")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<ServiceOrderResponse>> getByBookingId(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String bookingId) {
        ServiceOrderResponse result = serviceOrderService.getByBookingId(bookingId, resolveStaffId(userDetails));
        return ResponseEntity.ok(ApiResponse.success("Lấy phiếu chỉ định thành công", result));
    }

    // Tạo phiếu chỉ định DRAFT cho booking đang IN_PROGRESS
    // Nếu đã có DRAFT thì trả về phiếu hiện tại, không tạo mới
    @PostMapping
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<ServiceOrderResponse>> createDraft(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @Valid @RequestBody CreateServiceOrderRequest request) {
        ServiceOrderResponse result = serviceOrderService.createDraft(request, resolveStaffId(userDetails));
        return ResponseEntity.ok(ApiResponse.success("Tạo phiếu chỉ định thành công", result));
    }

    // Thêm dịch vụ vào phiếu chỉ định DRAFT
    @PostMapping("/{serviceOrderId}/items")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<ServiceOrderResponse>> addItem(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String serviceOrderId,
            @Valid @RequestBody AddServiceOrderItemRequest request) {
        ServiceOrderResponse result = serviceOrderService.addItem(serviceOrderId, request, resolveStaffId(userDetails));
        return ResponseEntity.ok(ApiResponse.success("Thêm dịch vụ vào phiếu thành công", result));
    }

    // Xóa dịch vụ khỏi phiếu chỉ định DRAFT
    @DeleteMapping("/{serviceOrderId}/items/{itemId}")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<ServiceOrderResponse>> removeItem(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String serviceOrderId,
            @PathVariable String itemId) {
        ServiceOrderResponse result = serviceOrderService.removeItem(serviceOrderId, itemId, resolveStaffId(userDetails));
        return ResponseEntity.ok(ApiResponse.success("Xóa dịch vụ khỏi phiếu thành công", result));
    }

    // Bác sĩ gửi phiếu sang quầy thu ngân: DRAFT → SENT
    // Lựa chọn luồng lưu trên phiếu; trạng thái ca chỉ đổi khi Invoice được lập.
    @PostMapping("/{serviceOrderId}/send")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<ServiceOrderResponse>> sendToCounter(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String serviceOrderId,
            @Valid @RequestBody ConfirmInvoiceRequest request) {
        ServiceOrderResponse result = serviceOrderService.sendToCounter(
                serviceOrderId, resolveStaffId(userDetails), request.getCollectionFlow());
        return ResponseEntity.ok(ApiResponse.success("Đã gửi phiếu chỉ định sang quầy thu ngân", result));
    }

    // Bác sĩ hủy phiếu chỉ định
    @PostMapping("/{serviceOrderId}/cancel")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ApiResponse<ServiceOrderResponse>> cancelOrder(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String serviceOrderId) {
        ServiceOrderResponse result = serviceOrderService.cancelOrder(serviceOrderId, resolveStaffId(userDetails));
        return ResponseEntity.ok(ApiResponse.success("Đã hủy phiếu chỉ định", result));
    }

    private String resolveStaffId(CustomUserDetails userDetails) {
        String staffId = userDetails.getStaffId();
        if (staffId == null) throw new AccessDeniedException("Tài khoản chưa gắn hồ sơ bác sĩ");
        return staffId;
    }
}
