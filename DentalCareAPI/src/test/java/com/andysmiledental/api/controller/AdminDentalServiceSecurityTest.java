package com.andysmiledental.api.controller;

import com.andysmiledental.api.controller.admin.AdminDentalServiceController;
import com.andysmiledental.api.service.interfaces.admin.IAdminDentalServiceService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.access.ExceptionTranslationFilter;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.lang.reflect.Proxy;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class AdminDentalServiceSecurityTest {

    @Configuration
    @EnableMethodSecurity
    static class Config {
        @Bean
        IAdminDentalServiceService dentalServiceService() {
            return (IAdminDentalServiceService) Proxy.newProxyInstance(
                    IAdminDentalServiceService.class.getClassLoader(),
                    new Class<?>[]{IAdminDentalServiceService.class},
                    (proxy, method, args) -> {
                        if (method.getDeclaringClass() == Object.class) {
                            return switch (method.getName()) {
                                case "hashCode" -> System.identityHashCode(proxy);
                                case "equals" -> proxy == args[0];
                                case "toString" -> "TestDentalService";
                                default -> null;
                            };
                        }
                        return method.getName().equals("getAll") ? Page.empty() : null;
                    });
        }

        @Bean
        AdminDentalServiceController controller(IAdminDentalServiceService service) {
            return new AdminDentalServiceController(service);
        }
    }

    private AnnotationConfigApplicationContext context;

    private AdminDentalServiceController controller;

    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        context = new AnnotationConfigApplicationContext(Config.class);
        controller = context.getBean(AdminDentalServiceController.class);
        mvc = MockMvcBuilders.standaloneSetup(controller)
                .addFilters(new ExceptionTranslationFilter(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
                .build();
    }

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
        context.close();
    }

    // Tạo xác thực theo role để kiểm tra annotation thật trên controller.
    private void loginAs(String role) {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(
                        "test-user", null, List.of(new SimpleGrantedAuthority("ROLE_" + role))));
    }

    // Bác sĩ vẫn đọc được danh sách và chi tiết dịch vụ.
    @Test
    void doctorCanReadServices() {
        loginAs("DOCTOR");

        assertEquals(200, controller.getAll(null, null, null, null, 0, 10).getStatusCode().value());
        assertEquals(200, controller.getById(1).getStatusCode().value());
    }

    // ADMIN có quyền gọi đầy đủ các phương thức ghi.
    @Test
    void adminCanWriteServices() {
        loginAs("ADMIN");

        assertEquals(200, controller.create(null).getStatusCode().value());
        assertEquals(200, controller.update(1, null).getStatusCode().value());
        assertEquals(200, controller.delete(1).getStatusCode().value());
        assertEquals(200, controller.toggleActive(1).getStatusCode().value());
    }

    // Mọi role ngoài ADMIN đều bị chặn trước khi gọi service ghi dữ liệu.
    @Test
    void nonAdminCannotWriteServices() {
        for (String role : List.of("DOCTOR", "RECEPTIONIST", "PATIENT")) {
            loginAs(role);
            assertThrows(AccessDeniedException.class, () -> controller.create(null));
            assertThrows(AccessDeniedException.class, () -> controller.update(1, null));
            assertThrows(AccessDeniedException.class, () -> controller.delete(1));
            assertThrows(AccessDeniedException.class, () -> controller.toggleActive(1));
        }
    }

    // Request không có tài khoản cũng không được ghi dịch vụ.
    @Test
    void unauthenticatedCannotWriteServices() {
        SecurityContextHolder.clearContext();
        assertThrows(RuntimeException.class, () -> controller.create(null));
        assertThrows(RuntimeException.class, () -> controller.update(1, null));
        assertThrows(RuntimeException.class, () -> controller.delete(1));
        assertThrows(RuntimeException.class, () -> controller.toggleActive(1));
    }

    // Kiểm tra mã HTTP của mọi thao tác ghi với từng role.
    @Test
    void writeEndpointsReturnExpectedHttpStatus() throws Exception {
        String body = """
                {"departmentId":1,"serviceName":"Kiểm tra quyền","serviceType":0,"price":100,"durationMinutes":30}
                """;

        loginAs("ADMIN");
        assertWriteStatus(body, 200);
        for (String role : List.of("DOCTOR", "RECEPTIONIST", "PATIENT")) {
            loginAs(role);
            assertWriteStatus(body, 403);
        }
        SecurityContextHolder.clearContext();
        assertWriteStatus(body, 401);
    }

    // Gửi đủ bốn HTTP method để bắt lỗi thiếu annotation ở một đường dẫn.
    private void assertWriteStatus(String body, int expectedStatus) throws Exception {
        mvc.perform(post("/api/admin/services").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().is(expectedStatus));
        mvc.perform(put("/api/admin/services/1").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().is(expectedStatus));
        mvc.perform(delete("/api/admin/services/1"))
                .andExpect(status().is(expectedStatus));
        mvc.perform(patch("/api/admin/services/1/toggle-active"))
                .andExpect(status().is(expectedStatus));
    }

    // Bác sĩ vẫn được GET qua đường dẫn HTTP.
    @Test
    void doctorReadEndpointsReturnOk() throws Exception {
        loginAs("DOCTOR");
        mvc.perform(get("/api/admin/services")).andExpect(status().isOk());
        mvc.perform(get("/api/admin/services/1")).andExpect(status().isOk());
    }
}
