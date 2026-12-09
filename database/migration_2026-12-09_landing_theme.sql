-- Giao diện hiệu ứng theme cho trang chủ công khai (Giáng sinh, Tết). Admin chọn, khách chỉ xem.
-- Chỉ thêm dữ liệu vào system_config, không đổi schema. Key đã có thì giữ nguyên (ON CONFLICT DO NOTHING).
-- Phải INSERT sẵn vì trang Cấu hình hệ thống chỉ cho sửa key đã tồn tại.
-- landing_theme: default | christmas | tet. landing_theme_density: 30 đến 160 (phần trăm số hạt rơi).
INSERT INTO system_config (config_key, config_value, description, updated_at) VALUES
    ('landing_theme',         'default', 'Theme trang chủ: default | christmas | tet',        now()),
    ('landing_theme_fall',    'true',    'Bật hiệu ứng tuyết, hoa mai, hoa đào rơi',            now()),
    ('landing_theme_deco',    'true',    'Bật trang trí (đèn lồng, lì xì, Santa, đèn dây...)', now()),
    ('landing_theme_density', '100',     'Mật độ hạt rơi, từ 30 đến 160',                      now())
ON CONFLICT (config_key) DO NOTHING;
