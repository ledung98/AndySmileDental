package com.andysmiledental.api.constant;

import java.time.LocalDateTime;
import java.time.ZoneId;

/*
 * Giờ phòng khám. Server Render chạy UTC nên LocalDateTime.now() trơn lệch 7 tiếng;
 * module bài viết luôn lấy giờ qua lớp này để hẹn giờ đăng và so sánh publishedAt đúng giờ Việt Nam.
 */
public final class ClinicTime {

    public static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private ClinicTime() {
    }

    // Thời điểm hiện tại theo giờ Việt Nam, dùng cho các cột timestamp không lưu múi giờ
    public static LocalDateTime now() {
        return LocalDateTime.now(ZONE);
    }
}
