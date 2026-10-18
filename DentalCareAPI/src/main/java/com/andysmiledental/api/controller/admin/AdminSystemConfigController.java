package com.andysmiledental.api.controller.admin;

import com.andysmiledental.api.dto.request.admin.UpdateSystemConfigRequest;
import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.admin.SystemConfigResponse;
import com.andysmiledental.api.service.interfaces.admin.IAdminSystemConfigService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/system-configs")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminSystemConfigController {

    private final IAdminSystemConfigService systemConfigService;

    // Lấy toàn bộ danh sách config để Admin xem qua giao diện
    @GetMapping
    public ResponseEntity<ApiResponse<List<SystemConfigResponse>>> getAllConfigs() {
        List<SystemConfigResponse> data = systemConfigService.getAllConfigs();
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách config thành công", data));
    }

    // Lấy một config theo key
    @GetMapping("/{key}")
    public ResponseEntity<ApiResponse<SystemConfigResponse>> getConfigByKey(@PathVariable String key) {
        SystemConfigResponse data = systemConfigService.getConfigByKey(key);
        return ResponseEntity.ok(ApiResponse.success("Lấy config thành công", data));
    }

    // Cập nhật giá trị config theo key — chỉ sửa value và description, không tạo key mới
    @PutMapping("/{key}")
    public ResponseEntity<ApiResponse<SystemConfigResponse>> updateConfig(
            @PathVariable String key,
            @Valid @RequestBody UpdateSystemConfigRequest request) {
        SystemConfigResponse data = systemConfigService.updateConfig(key, request);
        return ResponseEntity.ok(ApiResponse.success("Cập nhật config thành công", data));
    }
}

