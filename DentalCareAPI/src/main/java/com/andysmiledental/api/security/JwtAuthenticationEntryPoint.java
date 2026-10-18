package com.andysmiledental.api.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.stereotype.Component;

import java.io.IOException;

/**
 * Entry point xử lý khi request không có Authentication hợp lệ trong SecurityContext
 * (chưa đăng nhập, hoặc cookie accessToken thiếu/hỏng/hết hạn khiến JwtAuthenticationFilter
 * không set được Authentication). Không có entry point riêng thì Spring Security mặc định
 * trả 403 cho trường hợp này, gây nhầm lẫn với lỗi thiếu quyền (@PreAuthorize) — entry point
 * này đảm bảo trả đúng 401 theo chuẩn REST, để FE phân biệt được "chưa đăng nhập / hết phiên"
 * với "đã đăng nhập nhưng không đủ quyền".
 *
 * Tự ghi JSON thủ công (không dùng ObjectMapper/Jackson databind) vì project hiện dùng
 * spring-boot-starter-webmvc (Spring Boot 4.x), starter này không tự kéo theo jackson-databind
 * như spring-boot-starter-web cũ — message ở đây là hằng số cố định, không có input động nên
 * ghi tay vẫn an toàn, không cần thêm dependency mới vào pom.xml.
 */
@Component
public class JwtAuthenticationEntryPoint implements AuthenticationEntryPoint {

    private static final String MESSAGE = "Phiên đăng nhập đã hết hạn hoặc chưa đăng nhập, vui lòng đăng nhập lại";

    @Override
    public void commence(HttpServletRequest request,
                          HttpServletResponse response,
                          AuthenticationException authException) throws IOException {
        response.setStatus(HttpStatus.UNAUTHORIZED.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");

        // Ghi JSON thủ công, khớp đúng cấu trúc ApiResponse.fail(message): {success, message, data=null}
        String json = "{\"success\":false,\"message\":\"" + MESSAGE + "\"}";
        response.getWriter().write(json);
    }
}
