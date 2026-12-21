package com.andysmiledental.api.exception;

import com.andysmiledental.api.dto.response.ApiResponse;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.sql.SQLException;

import static org.assertj.core.api.Assertions.assertThat;

/** JUnit cho nhánh lỗi toàn vẹn dữ liệu: trùng khóa duy nhất trả 409, lỗi toàn vẹn khác vẫn trả 500 có mã lỗi. */
class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    /** SQLState 23505 (unique_violation) nằm sâu trong chuỗi nguyên nhân vẫn phải nhận ra và trả 409 message chung. */
    @Test
    void uniqueViolationReturnsConflictWithGenericMessage() {
        SQLException sql = new SQLException("ERROR: duplicate key value violates unique constraint \"booking_booking_code_key\"", "23505");
        DataIntegrityViolationException ex = new DataIntegrityViolationException("could not execute statement",
                new RuntimeException("wrapper", sql));

        ResponseEntity<ApiResponse<Void>> response = handler.handleDataIntegrity(ex);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().getMessage()).isEqualTo("Dữ liệu vừa được thay đổi bởi thao tác khác, vui lòng thử lại.");
        // Không lộ tên ràng buộc hay câu SQL
        assertThat(response.getBody().getMessage()).doesNotContain("booking_booking_code_key", "duplicate");
    }

    /** Khóa ngoại (23503) không phải trùng khóa duy nhất nên giữ nhánh 500 chung kèm mã lỗi. */
    @Test
    void otherIntegrityViolationKeepsInternalErrorWithErrorId() {
        SQLException sql = new SQLException("violates foreign key constraint", "23503");
        DataIntegrityViolationException ex = new DataIntegrityViolationException("could not execute statement", sql);

        ResponseEntity<ApiResponse<Void>> response = handler.handleDataIntegrity(ex);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().getMessage()).startsWith("Lỗi hệ thống. Mã lỗi: ");
    }

    /** DEF-03: đường dẫn không khớp endpoint nào trả 404 message chung, không lộ đường dẫn. */
    @Test
    void unknownPathReturnsNotFound() {
        NoResourceFoundException ex = new NoResourceFoundException(HttpMethod.GET, "/api/public/khong-ton-tai", "api/public/khong-ton-tai");

        ResponseEntity<ApiResponse<Void>> response = handler.handleNoResource(ex);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().getMessage()).isEqualTo("Không tìm thấy đường dẫn yêu cầu.");
    }
}
