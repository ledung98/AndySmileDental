package com.andysmiledental.api.controller.admin;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import com.andysmiledental.api.dto.request.admin.CreateStaffRequest;
import com.andysmiledental.api.dto.request.admin.UpdateStaffRequest;
import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.PageResponse;
import com.andysmiledental.api.dto.response.admin.StaffResponse;
import com.andysmiledental.api.service.interfaces.admin.IAdminStaffService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/admin/staffs")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminStaffController {

    private final IAdminStaffService adminStaffService;

    // Lấy danh sách staff có filter và phân trang
    @GetMapping
    public ResponseEntity<ApiResponse<PageResponse<StaffResponse>>> getAll(
            @RequestParam(required = false) String fullName,
            @RequestParam(required = false) Integer staffType,
            @RequestParam(required = false) Integer departmentId,
            @RequestParam(required = false) Boolean isActive,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") @Min(value = 1, message = "size tối thiểu là 1") @Max(value = 100, message = "size tối đa là 100") int size) {

        var result = adminStaffService.getAll(fullName, staffType, departmentId, isActive, page, size);
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách nhân viên thành công", PageResponse.from(result)));
    }

    // Lấy chi tiết 1 staff
    @GetMapping("/{staffId}")
    public ResponseEntity<ApiResponse<StaffResponse>> getById(@PathVariable String staffId) {
        return ResponseEntity.ok(ApiResponse.success("Lấy thông tin nhân viên thành công", adminStaffService.getById(staffId)));
    }

    // Tạo staff mới (Doctor hoặc Admin)
    @PostMapping
    public ResponseEntity<ApiResponse<StaffResponse>> create(@Valid @RequestBody CreateStaffRequest request) {
        return ResponseEntity.ok(ApiResponse.success("Tạo nhân viên thành công", adminStaffService.create(request)));
    }

    // Cập nhật thông tin staff
    @PutMapping("/{staffId}")
    public ResponseEntity<ApiResponse<StaffResponse>> update(
            @PathVariable String staffId,
            @Valid @RequestBody UpdateStaffRequest request) {
        return ResponseEntity.ok(ApiResponse.success("Cập nhật nhân viên thành công", adminStaffService.update(staffId, request)));
    }

    // Xoá mềm staff
    @DeleteMapping("/{staffId}")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable String staffId) {
        adminStaffService.delete(staffId);
        return ResponseEntity.ok(ApiResponse.success("Xoá nhân viên thành công", null));
    }

    // Kích hoạt / vô hiệu hoá staff
    @PatchMapping("/{staffId}/toggle-active")
    public ResponseEntity<ApiResponse<StaffResponse>> toggleActive(@PathVariable String staffId) {
        return ResponseEntity.ok(ApiResponse.success("Cập nhật trạng thái nhân viên thành công", adminStaffService.toggleActive(staffId)));
    }

    // Khoá / mở khoá account của staff
    @PatchMapping("/{staffId}/toggle-lock")
    public ResponseEntity<ApiResponse<StaffResponse>> toggleLock(@PathVariable String staffId) {
        return ResponseEntity.ok(ApiResponse.success("Cập nhật trạng thái khoá tài khoản thành công", adminStaffService.toggleLockAccount(staffId)));
    }

    // Upload avatar hộ cho staff (Admin chủ động gắn ảnh đại diện, không cần staff đó tự đăng nhập)
    @PostMapping(value = "/{staffId}/avatar", consumes = "multipart/form-data")
    public ResponseEntity<ApiResponse<StaffResponse>> uploadAvatar(
            @PathVariable String staffId,
            @RequestParam("file") MultipartFile file) {
        return ResponseEntity.ok(ApiResponse.success("Cập nhật ảnh đại diện thành công", adminStaffService.uploadAvatar(staffId, file)));
    }
}

