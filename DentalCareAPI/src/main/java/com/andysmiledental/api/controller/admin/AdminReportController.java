package com.andysmiledental.api.controller.admin;

import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.admin.AdminReportResponse;
import com.andysmiledental.api.service.interfaces.admin.IAdminReportService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/admin/reports")
@RequiredArgsConstructor
public class AdminReportController {

    private final IAdminReportService reportService;

    // Lấy báo cáo tháng: mặc định tháng hiện tại nếu không truyền tham số
    @GetMapping("/monthly")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<AdminReportResponse>> getMonthlyReport(
            @RequestParam(required = false) Integer month,
            @RequestParam(required = false) Integer year
    ) {
        // Nếu không truyền month/year thì dùng tháng và năm hiện tại
        LocalDate now = LocalDate.now();
        int resolvedMonth = (month != null) ? month : now.getMonthValue();
        int resolvedYear  = (year  != null) ? year  : now.getYear();

        AdminReportResponse data = reportService.getMonthlyReport(resolvedMonth, resolvedYear);
        return ResponseEntity.ok(ApiResponse.success("Lấy báo cáo tháng thành công", data));
    }
}


