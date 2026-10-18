package com.andysmiledental.api.service.interfaces.admin;

import com.andysmiledental.api.dto.request.admin.UpdateSystemConfigRequest;
import com.andysmiledental.api.dto.response.admin.SystemConfigResponse;
import java.util.List;

public interface IAdminSystemConfigService {
    // Lấy toàn bộ danh sách config
    List<SystemConfigResponse> getAllConfigs();

    // Lấy một config theo key
    SystemConfigResponse getConfigByKey(String key);

    // Cập nhật giá trị và mô tả của một config theo key
    SystemConfigResponse updateConfig(String key, UpdateSystemConfigRequest request);
}
