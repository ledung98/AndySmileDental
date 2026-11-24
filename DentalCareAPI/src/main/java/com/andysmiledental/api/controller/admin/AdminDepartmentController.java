package com.andysmiledental.api.controller.admin;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import com.andysmiledental.api.dto.request.admin.CreateDepartmentRequest;
import com.andysmiledental.api.dto.request.admin.UpdateDepartmentRequest;
import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.PageResponse;
import com.andysmiledental.api.dto.response.admin.DepartmentResponse;
import com.andysmiledental.api.service.interfaces.admin.IAdminDepartmentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/departments")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminDepartmentController {

    private final IAdminDepartmentService departmentService;

    // Lấy danh sách khoa có filter tên, trạng thái, phân trang
    @GetMapping
    public ResponseEntity<ApiResponse<PageResponse<DepartmentResponse>>> getAll(
            @RequestParam(required = false) String name,
            @RequestParam(required = false) Boolean isActive,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") @Min(value = 1, message = "size tối thiểu là 1") @Max(value = 100, message = "size tối đa là 100") int size) {

        Page<DepartmentResponse> result = departmentService.getAll(name, isActive, page, size);
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách khoa thành công",
                PageResponse.from(result)));
    }

    // Lấy chi tiết 1 khoa
    @GetMapping("/{departmentId}")
    public ResponseEntity<ApiResponse<DepartmentResponse>> getById(@PathVariable Integer departmentId) {
        return ResponseEntity.ok(ApiResponse.success("Lấy thông tin khoa thành công",
                departmentService.getById(departmentId)));
    }

    // Tạo khoa mới
    @PostMapping
    public ResponseEntity<ApiResponse<DepartmentResponse>> create(
            @Valid @RequestBody CreateDepartmentRequest request) {
        return ResponseEntity.ok(ApiResponse.success("Tạo khoa thành công",
                departmentService.create(request)));
    }

    // Cập nhật thông tin khoa
    @PutMapping("/{departmentId}")
    public ResponseEntity<ApiResponse<DepartmentResponse>> update(
            @PathVariable Integer departmentId,
            @Valid @RequestBody UpdateDepartmentRequest request) {
        return ResponseEntity.ok(ApiResponse.success("Cập nhật khoa thành công",
                departmentService.update(departmentId, request)));
    }

    // Xoá mềm khoa
    @DeleteMapping("/{departmentId}")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable Integer departmentId) {
        departmentService.delete(departmentId);
        return ResponseEntity.ok(ApiResponse.success("Xoá khoa thành công", null));
    }

    // Kích hoạt hoặc vô hiệu hoá khoa
    @PatchMapping("/{departmentId}/toggle-active")
    public ResponseEntity<ApiResponse<DepartmentResponse>> toggleActive(@PathVariable Integer departmentId) {
        return ResponseEntity.ok(ApiResponse.success("Cập nhật trạng thái khoa thành công",
                departmentService.toggleActive(departmentId)));
    }

    // Chỉ định trưởng khoa
    @PatchMapping("/{departmentId}/head/{staffId}")
    public ResponseEntity<ApiResponse<Void>> setHead(
            @PathVariable Integer departmentId,
            @PathVariable String staffId) {
        departmentService.setHeadOfDepartment(departmentId, staffId);
        return ResponseEntity.ok(ApiResponse.success("Chỉ định trưởng khoa thành công", null));
    }

    // Xoá trưởng khoa
    @DeleteMapping("/{departmentId}/head")
    public ResponseEntity<ApiResponse<Void>> removeHead(@PathVariable Integer departmentId) {
        departmentService.removeHeadOfDepartment(departmentId);
        return ResponseEntity.ok(ApiResponse.success("Xoá trưởng khoa thành công", null));
    }
}

