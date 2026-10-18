package com.andysmiledental.api.controller.admin;

import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.admin.DashboardResponse;
import com.andysmiledental.api.service.interfaces.admin.IAdminDashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/dashboard")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminDashboardController {

    private final IAdminDashboardService dashboardService;

    // Lấy toàn bộ dữ liệu dashboard: thống kê tổng quan, biểu đồ 7 ngày, top khoa, top bác sĩ
    @GetMapping
    public ResponseEntity<ApiResponse<DashboardResponse>> getDashboard() {
        DashboardResponse data = dashboardService.getDashboard();
        return ResponseEntity.ok(ApiResponse.success("Lấy dữ liệu dashboard thành công", data));
    }
}

