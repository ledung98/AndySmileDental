package com.andysmiledental.api.service.impl.admin;

import com.andysmiledental.api.dto.request.admin.UpdateSystemConfigRequest;
import com.andysmiledental.api.dto.response.admin.SystemConfigResponse;
import com.andysmiledental.api.entity.SystemConfig;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.SystemConfigRepository;
import com.andysmiledental.api.service.interfaces.admin.IAdminSystemConfigService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AdminSystemConfigServiceImpl implements IAdminSystemConfigService {

    private final SystemConfigRepository systemConfigRepository;

    // Lấy toàn bộ danh sách config, sắp xếp theo key
    @Override
    public List<SystemConfigResponse> getAllConfigs() {
        return systemConfigRepository.findAll()
                .stream()
                .sorted((a, b) -> a.getConfigKey().compareTo(b.getConfigKey()))
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    // Lấy một config theo key, ném NotFoundException nếu không tìm thấy
    @Override
    public SystemConfigResponse getConfigByKey(String key) {
        SystemConfig config = systemConfigRepository.findById(key)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy config với key: " + key));
        return toResponse(config);
    }

    // Cập nhật configValue và description theo key, không cho phép tạo key mới
    @Override
    @Transactional
    public SystemConfigResponse updateConfig(String key, UpdateSystemConfigRequest request) {
        SystemConfig config = systemConfigRepository.findById(key)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy config với key: " + key));

        config.setConfigValue(request.getConfigValue());

        // Chỉ cập nhật description nếu client có truyền lên
        if (request.getDescription() != null) {
            config.setDescription(request.getDescription());
        }

        SystemConfig saved = systemConfigRepository.save(config);
        return toResponse(saved);
    }

    // Map entity SystemConfig sang DTO response
    private SystemConfigResponse toResponse(SystemConfig config) {
        return SystemConfigResponse.builder()
                .configKey(config.getConfigKey())
                .configValue(config.getConfigValue())
                .description(config.getDescription())
                .updatedAt(config.getUpdatedAt())
                .build();
    }
}

