package com.andysmiledental.api.controller;

import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Role;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.security.CustomUserDetails;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.Set;
import java.util.UUID;

import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

// Test toàn bộ Spring context bao gồm Security — @SpringBootTest load đủ bean
// Không dùng @AutoConfigureMockMvc (Spring Boot 4.x tách module riêng, dễ lỗi resolve)
// Thay bằng MockMvcBuilders.webAppContextSetup + springSecurity() — ổn định hơn trên mọi IDE
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.MOCK)
@Testcontainers
@ActiveProfiles("test")
class InvoiceAndBookingControllerTest {

    // Testcontainers PostgreSQL — @SpringBootTest cần DB thật vì load toàn bộ context
    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16");

    // MockMvc tự dựng từ WebApplicationContext — không cần @AutoConfigureMockMvc
    MockMvc mockMvc;

    @Autowired WebApplicationContext webApplicationContext;

    // ID giả — không cần tồn tại trong DB cho các test role-check
    private static final String FAKE_INVOICE_ID  = UUID.randomUUID().toString();
    private static final String FAKE_BOOKING_ID  = UUID.randomUUID().toString();
    private static final String FAKE_ACCOUNT_ID  = UUID.randomUUID().toString();

    @BeforeEach
    void setUp() {
        // Dựng MockMvc có đủ Spring Security filter chain
        mockMvc = MockMvcBuilders
                .webAppContextSetup(webApplicationContext)
                .apply(springSecurity())
                .build();
        // Đảm bảo mỗi test bắt đầu với SecurityContext rỗng
        SecurityContextHolder.clearContext();
    }

    /* Dựng Principal trực tiếp vào SecurityContext — dùng cho test yêu cầu role cụ thể
     * mà không cần insert Account vào DB (CustomUserDetailsService.loadByUsername không được gọi).
     * Cách này bypass JWT filter nhưng vẫn kích hoạt @PreAuthorize đúng role. */
    private void loginAs(String roleName) {
        Role role = new Role();
        role.setRoleName(roleName);

        Account account = Account.builder()
                .accountId(FAKE_ACCOUNT_ID)
                .passwordHash("$2a$10$placeholder")
                .failedLoginAttempts(0)
                .noshowCount(0)
                .consecutiveNoshowCount(0)
                .noshowUnlockCount(0)
                .cancelCount(0)
                .locked(false)
                .active(true)
                .deleted(false)
                .roles(Set.of(role))
                .build();

        // Endpoint bác sĩ lấy staffId từ tài khoản; thiếu hồ sơ bác sĩ sẽ bị 403 do kiểm tra sở hữu
        if ("DOCTOR".equals(roleName)) {
            account.setStaff(Staff.builder().staffId(UUID.randomUUID().toString()).build());
        }

        CustomUserDetails userDetails = new CustomUserDetails(account);
        UsernamePasswordAuthenticationToken auth =
                new UsernamePasswordAuthenticationToken(userDetails, null, userDetails.getAuthorities());
        SecurityContextHolder.getContext().setAuthentication(auth);
    }

    /* ═══════════════════════════════════════════════════
       C1 — Endpoint confirm invoice (PATCH /api/doctor/...)
       Endpoint bị ẩn theo Sprint 1.3 nên dùng endpoint còn hoạt động:
       GET /api/doctor/invoices/booking/{bookingId} — hasRole('DOCTOR')
       ═══════════════════════════════════════════════════ */

    @Test
    @DisplayName("C1.1 — DOCTOR truy cập GET invoice/booking → 200 (hoặc 404 nếu bookingId không tồn tại)")
    void getInvoiceByBooking_asDoctor_allowed() throws Exception {
        loginAs("DOCTOR");

        mockMvc.perform(get("/api/doctor/invoices/booking/" + FAKE_BOOKING_ID)
                        .contentType(MediaType.APPLICATION_JSON))
                // 200 = OK, 404 = không tìm thấy booking — đều không phải 403
                .andExpect(status().is(org.hamcrest.Matchers.not(403)));
    }

    @Test
    @DisplayName("C1.2 — PATIENT truy cập GET invoice/booking của Doctor → 403 Forbidden")
    void getInvoiceByBooking_asPatient_forbidden() throws Exception {
        loginAs("PATIENT");

        mockMvc.perform(get("/api/doctor/invoices/booking/" + FAKE_BOOKING_ID)
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("C1.3 — ADMIN truy cập GET invoice/booking của Doctor → 403 Forbidden")
    void getInvoiceByBooking_asAdmin_forbidden() throws Exception {
        loginAs("ADMIN");

        mockMvc.perform(get("/api/doctor/invoices/booking/" + FAKE_BOOKING_ID)
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isForbidden());
    }

    /* ═══════════════════════════════════════════════════
       C2 — Endpoint markPaid (PATCH /api/admin/cashier/invoices/{invoiceId}/mark-paid)
       Role: hasAnyRole('ADMIN','RECEPTIONIST')
       ═══════════════════════════════════════════════════ */

    @Test
    @DisplayName("C2.1 — ADMIN gọi markPaid → không phải 403 (có thể 400/404 vì invoiceId giả)")
    void markPaid_asAdmin_allowed() throws Exception {
        loginAs("ADMIN");

        mockMvc.perform(patch("/api/admin/cashier/invoices/" + FAKE_INVOICE_ID + "/mark-paid")
                        .param("paymentMethod", "0")
                        // Header bắt buộc; thiếu thì Spring lỗi 500 trước khi tới bước kiểm quyền
                        .header("Idempotency-Key", UUID.randomUUID().toString())
                        .contentType(MediaType.APPLICATION_JSON))
                // Không phải 403 — ADMIN có quyền. 404/400/500 là chấp nhận được vì invoiceId giả
                .andExpect(status().is(org.hamcrest.Matchers.not(403)));
    }

    @Test
    @DisplayName("C2.2 — DOCTOR gọi markPaid → 403 Forbidden (bác sĩ không được xác nhận thu tiền)")
    void markPaid_asDoctor_forbidden() throws Exception {
        loginAs("DOCTOR");

        mockMvc.perform(patch("/api/admin/cashier/invoices/" + FAKE_INVOICE_ID + "/mark-paid")
                        .param("paymentMethod", "0")
                        // Header bắt buộc; thiếu thì Spring lỗi 500 trước khi tới bước kiểm quyền
                        .header("Idempotency-Key", UUID.randomUUID().toString())
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("C2.3 — PATIENT gọi markPaid → 403 Forbidden")
    void markPaid_asPatient_forbidden() throws Exception {
        loginAs("PATIENT");

        mockMvc.perform(patch("/api/admin/cashier/invoices/" + FAKE_INVOICE_ID + "/mark-paid")
                        .param("paymentMethod", "0")
                        // Header bắt buộc; thiếu thì Spring lỗi 500 trước khi tới bước kiểm quyền
                        .header("Idempotency-Key", UUID.randomUUID().toString())
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isForbidden());
    }

    /* ═══════════════════════════════════════════════════
       C3 — Endpoint search booking (GET /api/admin/bookings)
       Kiểm tra: không token → 401; ADMIN → 200, response có field success và data
       ═══════════════════════════════════════════════════ */

    @Test
    @DisplayName("C3.1 — Không có token → 401 Unauthorized")
    void searchBookings_noToken_unauthorized() throws Exception {
        // Không gắn cookie, không loginAs → SecurityContext rỗng
        mockMvc.perform(get("/api/admin/bookings")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("C3.2 — ADMIN gọi search booking → 200, response JSON có field success và data")
    void searchBookings_asAdmin_okWithApiResponse() throws Exception {
        loginAs("ADMIN");

        mockMvc.perform(get("/api/admin/bookings")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                // Kiểm tra response bọc trong ApiResponse: có field success và data
                .andExpect(jsonPath("$.success").exists())
                .andExpect(jsonPath("$.data").exists());
    }

    @Test
    @DisplayName("C3.3 — PATIENT gọi search booking Admin → 403 Forbidden")
    void searchBookings_asPatient_forbidden() throws Exception {
        loginAs("PATIENT");

        mockMvc.perform(get("/api/admin/bookings")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isForbidden());
    }

    /* ═══════════════════════════════════════════════════
       C4 — Endpoint tạo lịch làm việc (POST /api/doctor/schedules)
       Role: hasRole('DOCTOR')
       ═══════════════════════════════════════════════════ */

    @Test
    @DisplayName("C4.1 — DOCTOR POST /api/doctor/schedules → không phải 403 (400 nếu body thiếu field)")
    void createSchedule_asDoctor_allowed() throws Exception {
        loginAs("DOCTOR");

        // Body rỗng sẽ bị 400 validation — nhưng không phải 403, chứng tỏ role đúng
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .post("/api/doctor/schedules")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().is(org.hamcrest.Matchers.not(403)));
    }

    // Body hợp lệ đủ 5 trường bắt buộc: @Valid chạy trước @PreAuthorize nên body rỗng sẽ ra 400 chứ không phải 403.
    // workDate lấy ngày mai vì DTO có @FutureOrPresent.
    private static String validCreateScheduleBody() {
        return "{\"serviceId\":1,\"workDate\":\"" + java.time.LocalDate.now().plusDays(1)
                + "\",\"startTime\":\"09:00:00\",\"endTime\":\"09:30:00\",\"maxSlots\":1}";
    }

    @Test
    @DisplayName("C4.2 — PATIENT POST /api/doctor/schedules → 403 Forbidden")
    void createSchedule_asPatient_forbidden() throws Exception {
        loginAs("PATIENT");

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .post("/api/doctor/schedules")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validCreateScheduleBody()))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("C4.3 — ADMIN POST /api/doctor/schedules → 403 Forbidden (Admin không tạo lịch bác sĩ)")
    void createSchedule_asAdmin_forbidden() throws Exception {
        loginAs("ADMIN");

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .post("/api/doctor/schedules")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validCreateScheduleBody()))
                .andExpect(status().isForbidden());
    }
}
