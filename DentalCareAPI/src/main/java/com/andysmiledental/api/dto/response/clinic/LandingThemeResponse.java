package com.andysmiledental.api.dto.response.clinic;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

/*
 * Giao diện theme hiện hành của trang chủ, đọc từ các key landing_theme* trong system_config.
 * Dùng chung cho API công khai (khách chỉ xem) và API Admin.
 */
@Getter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class LandingThemeResponse {

    // default, christmas hoặc tet
    private String theme;
    // Bật hiệu ứng tuyết, hoa mai, hoa đào rơi
    private boolean fall;
    // Bật trang trí (đèn lồng, lì xì, Santa, đèn dây)
    private boolean deco;
    // Mật độ hạt rơi, từ 30 đến 160 (phần trăm)
    private int density;
}
