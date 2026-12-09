package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.dto.request.admin.UpdateLandingThemeRequest;
import com.andysmiledental.api.dto.response.clinic.LandingThemeResponse;
import com.andysmiledental.api.entity.SystemConfig;
import com.andysmiledental.api.repository.SystemConfigRepository;
import com.andysmiledental.api.service.interfaces.shared.ILandingThemeService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class LandingThemeServiceImpl implements ILandingThemeService {

    private static final String KEY_THEME = "landing_theme";
    private static final String KEY_FALL = "landing_theme_fall";
    private static final String KEY_DECO = "landing_theme_deco";
    private static final String KEY_DENSITY = "landing_theme_density";

    private static final Set<String> THEMES = Set.of("default", "christmas", "tet");
    private static final String DEFAULT_THEME = "default";
    private static final int DEFAULT_DENSITY = 100;
    private static final int MIN_DENSITY = 30;
    private static final int MAX_DENSITY = 160;

    private final SystemConfigRepository systemConfigRepository;

    /*
     * Đọc 4 key theme. Admin vẫn có thể sửa tay các key này ở trang Cấu hình hệ thống nên mọi giá trị
     * đều được kiểm lại; giá trị lạ rơi về mặc định để trang chủ của khách luôn hiển thị bình thường.
     */
    @Override
    public LandingThemeResponse getTheme() {
        Map<String, String> values = systemConfigRepository
                .findAllById(List.of(KEY_THEME, KEY_FALL, KEY_DECO, KEY_DENSITY)).stream()
                .collect(Collectors.toMap(SystemConfig::getConfigKey, c -> c.getConfigValue().trim(),
                        (a, b) -> a));
        String theme = values.getOrDefault(KEY_THEME, DEFAULT_THEME);
        return LandingThemeResponse.builder()
                .theme(THEMES.contains(theme) ? theme : DEFAULT_THEME)
                .fall(parseBool(values.get(KEY_FALL)))
                .deco(parseBool(values.get(KEY_DECO)))
                .density(parseDensity(values.get(KEY_DENSITY)))
                .build();
    }

    /*
     * Lưu 4 key trong một transaction. Nếu key chưa có (chưa chạy migration trên môi trường này)
     * thì tạo mới thay vì báo lỗi, để Admin lưu được ngay.
     */
    @Override
    @Transactional
    public LandingThemeResponse updateTheme(UpdateLandingThemeRequest request) {
        save(KEY_THEME, request.getTheme(), "Theme trang chủ: default | christmas | tet");
        save(KEY_FALL, String.valueOf(request.getFall()), "Bật hiệu ứng tuyết, hoa mai, hoa đào rơi");
        save(KEY_DECO, String.valueOf(request.getDeco()), "Bật trang trí (đèn lồng, lì xì, Santa, đèn dây...)");
        save(KEY_DENSITY, String.valueOf(request.getDensity()), "Mật độ hạt rơi, từ 30 đến 160");
        return getTheme();
    }

    // Cập nhật giá trị của một key, tạo dòng mới kèm mô tả nếu chưa tồn tại
    private void save(String key, String value, String description) {
        SystemConfig config = systemConfigRepository.findById(key)
                .orElseGet(() -> SystemConfig.builder().configKey(key).description(description).build());
        config.setConfigValue(value);
        systemConfigRepository.save(config);
    }

    // Thiếu giá trị thì coi là bật; chỉ chuỗi "false" mới tắt
    private boolean parseBool(String value) {
        return value == null || !value.equalsIgnoreCase("false");
    }

    // Mật độ hỏng hoặc ngoài khoảng cho phép thì dùng mặc định
    private int parseDensity(String value) {
        try {
            int n = Integer.parseInt(value);
            return n >= MIN_DENSITY && n <= MAX_DENSITY ? n : DEFAULT_DENSITY;
        } catch (NumberFormatException e) {
            return DEFAULT_DENSITY;
        }
    }
}
