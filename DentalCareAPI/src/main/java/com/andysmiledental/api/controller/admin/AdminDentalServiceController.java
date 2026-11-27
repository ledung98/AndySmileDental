package com.andysmiledental.api.controller.admin;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import com.andysmiledental.api.dto.request.admin.CreateDentalServiceRequest;
import com.andysmiledental.api.dto.request.admin.UpdateDentalServiceRequest;
import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.PageResponse;
import com.andysmiledental.api.dto.response.admin.DentalServiceResponse;
import com.andysmiledental.api.service.interfaces.admin.IAdminDentalServiceService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/services")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('ADMIN', 'DOCTOR')")
public class AdminDentalServiceController {

    private final IAdminDentalServiceService dentalServiceService;

    // Lấy danh sách dịch vụ có filter tên, khoa, loại, trạng thái, phân trang
    @GetMapping
    public ResponseEntity<ApiResponse<PageResponse<DentalServiceResponse>>> getAll(
            @RequestParam(required = false) String name,
            @RequestParam(required = false) Integer departmentId,
            @RequestParam(required = false) Integer serviceType,
            @RequestParam(required = false) Boolean isActive,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") @Min(value = 1, message = "size tối thiểu là 1") @Max(value = 100, message = "size tối đa là 100") int size) {

        Page<DentalServiceResponse> result = dentalServiceService.getAll(name, departmentId, serviceType, isActive, page, size);
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách dịch vụ thành công",
                PageResponse.from(result)));
    }

    // Lấy chi tiết 1 dịch vụ
    @GetMapping("/{serviceId}")
    public ResponseEntity<ApiResponse<DentalServiceResponse>> getById(@PathVariable Integer serviceId) {
        return ResponseEntity.ok(ApiResponse.success("Lấy thông tin dịch vụ thành công",
                dentalServiceService.getById(serviceId)));
    }

    // Tạo dịch vụ mới
    @PreAuthorize("hasRole('ADMIN')")
    @PostMapping
    public ResponseEntity<ApiResponse<DentalServiceResponse>> create(
            @Valid @RequestBody CreateDentalServiceRequest request) {
        return ResponseEntity.ok(ApiResponse.success("Tạo dịch vụ thành công",
                dentalServiceService.create(request)));
    }

    // Cập nhật thông tin dịch vụ
    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping("/{serviceId}")
    public ResponseEntity<ApiResponse<DentalServiceResponse>> update(
            @PathVariable Integer serviceId,
            @Valid @RequestBody UpdateDentalServiceRequest request) {
        return ResponseEntity.ok(ApiResponse.success("Cập nhật dịch vụ thành công",
                dentalServiceService.update(serviceId, request)));
    }

    // Xoá mềm dịch vụ
    @PreAuthorize("hasRole('ADMIN')")
    @DeleteMapping("/{serviceId}")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable Integer serviceId) {
        dentalServiceService.delete(serviceId);
        return ResponseEntity.ok(ApiResponse.success("Xoá dịch vụ thành công", null));
    }

    // Kích hoạt hoặc vô hiệu hoá dịch vụ
    @PreAuthorize("hasRole('ADMIN')")
    @PatchMapping("/{serviceId}/toggle-active")
    public ResponseEntity<ApiResponse<DentalServiceResponse>> toggleActive(@PathVariable Integer serviceId) {
        return ResponseEntity.ok(ApiResponse.success("Cập nhật trạng thái dịch vụ thành công",
                dentalServiceService.toggleActive(serviceId)));
    }
}

