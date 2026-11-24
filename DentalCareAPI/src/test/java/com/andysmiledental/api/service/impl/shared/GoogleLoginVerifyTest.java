package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Role;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.exception.BadRequestException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** TASK-S4: kiểm tra claims của Google ID token và chặn tài khoản nhân viên đăng nhập bằng Google. */
class GoogleLoginVerifyTest {

    private static final String CLIENT_ID = "client-test.apps.googleusercontent.com";
    private static final long NOW = 1_800_000_000L;

    // Tạo bộ claims hợp lệ như tokeninfo trả về; từng test sửa một field để thử nhánh lỗi
    private ObjectNode validClaims() {
        ObjectNode node = new ObjectMapper().createObjectNode();
        node.put("aud", CLIENT_ID);
        node.put("iss", "https://accounts.google.com");
        node.put("exp", String.valueOf(NOW + 600));
        node.put("email", "benhnhan@example.com");
        node.put("email_verified", "true");
        node.put("name", "Bệnh nhân Google");
        return node;
    }

    // Tạo account với một role cho trước
    private Account accountWithRole(String roleName) {
        Role role = mock(Role.class);
        when(role.getRoleName()).thenReturn(roleName);
        return Account.builder().accountId("acc-1").roles(Set.of(role)).build();
    }

    /** Token hợp lệ thì trả email và tên. */
    @Test
    void validClaimsPass() {
        var identity = AuthServiceImpl.verifyGoogleClaims(validClaims(), CLIENT_ID, NOW);
        assertThat(identity.email()).isEqualTo("benhnhan@example.com");
        assertThat(identity.fullName()).isEqualTo("Bệnh nhân Google");
    }

    /** Token cấp cho client khác (aud sai) bị từ chối. */
    @Test
    void wrongAudienceRejected() {
        ObjectNode claims = validClaims();
        claims.put("aud", "ung-dung-khac.apps.googleusercontent.com");
        assertThatThrownBy(() -> AuthServiceImpl.verifyGoogleClaims(claims, CLIENT_ID, NOW))
                .isInstanceOf(BadRequestException.class);
    }

    /** Thiếu cấu hình client-id thì không chấp nhận token nào. */
    @Test
    void blankClientIdRejected() {
        assertThatThrownBy(() -> AuthServiceImpl.verifyGoogleClaims(validClaims(), "", NOW))
                .isInstanceOf(BadRequestException.class);
    }

    /** Issuer không phải Google bị từ chối. */
    @Test
    void wrongIssuerRejected() {
        ObjectNode claims = validClaims();
        claims.put("iss", "https://evil.example.com");
        assertThatThrownBy(() -> AuthServiceImpl.verifyGoogleClaims(claims, CLIENT_ID, NOW))
                .isInstanceOf(BadRequestException.class);
    }

    /** Email chưa xác minh bị từ chối. */
    @Test
    void unverifiedEmailRejected() {
        ObjectNode claims = validClaims();
        claims.put("email_verified", "false");
        assertThatThrownBy(() -> AuthServiceImpl.verifyGoogleClaims(claims, CLIENT_ID, NOW))
                .isInstanceOf(BadRequestException.class);
    }

    /** Token đã hết hạn bị từ chối. */
    @Test
    void expiredTokenRejected() {
        ObjectNode claims = validClaims();
        claims.put("exp", String.valueOf(NOW - 1));
        assertThatThrownBy(() -> AuthServiceImpl.verifyGoogleClaims(claims, CLIENT_ID, NOW))
                .isInstanceOf(BadRequestException.class);
    }

    /** Google trả lỗi (token giả hoặc access token) thì bị từ chối. */
    @Test
    void errorResponseRejected() {
        ObjectNode claims = new ObjectMapper().createObjectNode();
        claims.put("error", "invalid_token");
        assertThatThrownBy(() -> AuthServiceImpl.verifyGoogleClaims(claims, CLIENT_ID, NOW))
                .isInstanceOf(BadRequestException.class);
    }

    /** Tài khoản role DOCTOR bị từ chối với message chung. */
    @Test
    void doctorAccountRejected() {
        assertThatThrownBy(() -> AuthServiceImpl.ensurePatientOnlyAccount(accountWithRole("DOCTOR")))
                .isInstanceOf(BadRequestException.class)
                .hasMessage("Không thể đăng nhập bằng Google. Vui lòng dùng tài khoản và mật khẩu.");
    }

    /** Account gắn Staff bị từ chối dù role là PATIENT. */
    @Test
    void accountWithStaffRejected() {
        Account account = accountWithRole("PATIENT");
        account.setStaff(mock(Staff.class));
        assertThatThrownBy(() -> AuthServiceImpl.ensurePatientOnlyAccount(account))
                .isInstanceOf(BadRequestException.class);
    }

    /** Tài khoản bệnh nhân thuần được phép. */
    @Test
    void patientAccountAllowed() {
        assertThatCode(() -> AuthServiceImpl.ensurePatientOnlyAccount(accountWithRole("PATIENT")))
                .doesNotThrowAnyException();
    }
}
