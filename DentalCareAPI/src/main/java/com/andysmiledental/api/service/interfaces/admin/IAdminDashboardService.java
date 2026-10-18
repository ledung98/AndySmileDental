package com.andysmiledental.api.service.interfaces.admin;

import com.andysmiledental.api.dto.response.admin.DashboardResponse;

public interface IAdminDashboardService {
    // Lấy toàn bộ dữ liệu dashboard admin
    DashboardResponse getDashboard();
}
