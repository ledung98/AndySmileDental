package com.andysmiledental.api.dto.request.admin;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/* Admin chọn theme cho trang chủ. Giá trị ngoài danh sách cho phép bị từ chối ngay ở đây. */
@Getter @Setter
@NoArgsConstructor
public class UpdateLandingThemeRequest {

    @NotNull(message = "Chọn một giao diện cho trang chủ")
    @Pattern(regexp = "default|christmas|tet", message = "Giao diện không hợp lệ")
    private String theme;

    @NotNull(message = "Chọn bật hoặc tắt hiệu ứng rơi")
    private Boolean fall;

    @NotNull(message = "Chọn bật hoặc tắt trang trí")
    private Boolean deco;

    @NotNull(message = "Nhập mật độ hạt rơi")
    @Min(value = 30, message = "Mật độ từ 30 đến 160")
    @Max(value = 160, message = "Mật độ từ 30 đến 160")
    private Integer density;
}
