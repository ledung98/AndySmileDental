package com.andysmiledental.api.exception;

import com.andysmiledental.api.dto.response.ApiResponse;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.ConstraintViolationException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.MessageSourceResolvable;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.authorization.AuthorizationDeniedException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingRequestHeaderException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.ServletRequestBindingException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MultipartException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.sql.SQLException;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(BadRequestException.class)
    public ResponseEntity<ApiResponse<Void>> handleBadRequest(BadRequestException ex) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(ApiResponse.fail(ex.getMessage()));
    }

    @ExceptionHandler(NotFoundException.class)
    public ResponseEntity<ApiResponse<Void>> handleNotFound(NotFoundException ex) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(ApiResponse.fail(ex.getMessage()));
    }

    // Đường dẫn không khớp endpoint nào: Spring ném NoResourceFoundException.
    // Trả 404 thay cho 500 của handler chung (DEF-03); không đưa đường dẫn vào message.
    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ApiResponse<Void>> handleNoResource(NoResourceFoundException ex) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(ApiResponse.fail("Không tìm thấy đường dẫn yêu cầu."));
    }

    @ExceptionHandler(ConflictException.class)
    public ResponseEntity<ApiResponse<Void>> handleConflict(ConflictException ex) {
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(ApiResponse.fail(ex.getMessage()));
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ApiResponse<Void>> handleAccessDenied(AccessDeniedException ex) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(ApiResponse.fail(ex.getMessage()));
    }

    // Bat AuthorizationDeniedException cua Spring Security (nem ra khi @PreAuthorize kiem tra role/quyen that bai).
    // Day la class khac voi AccessDeniedException tu dinh nghia cua project (com.andysmiledental.api.exception),
    // neu khong bat rieng se roi vao handleGeneral() va bi tra ve 500 thay vi 403 dung chuan REST.
    @ExceptionHandler(AuthorizationDeniedException.class)
    public ResponseEntity<ApiResponse<Void>> handleAuthorizationDenied(AuthorizationDeniedException ex) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(ApiResponse.fail("Bạn không có quyền thực hiện hành động này"));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiResponse<Void>> handleValidation(MethodArgumentNotValidException ex) {
        String message = ex.getBindingResult().getFieldErrors().stream()
                .map(e -> e.getField() + ": " + e.getDefaultMessage())
                .collect(Collectors.joining(", "));
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(ApiResponse.fail(message));
    }

    // Ràng buộc trên @RequestParam (ví dụ @Max cho size) vi phạm: Spring kiểm tra sẵn và ném lỗi này, trả 400
    @ExceptionHandler(HandlerMethodValidationException.class)
    public ResponseEntity<ApiResponse<Void>> handleMethodValidation(HandlerMethodValidationException ex) {
        String message = ex.getAllErrors().stream()
                .map(MessageSourceResolvable::getDefaultMessage)
                .filter(Objects::nonNull)
                .collect(Collectors.joining(", "));
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(ApiResponse.fail(message.isBlank() ? "Tham số không hợp lệ" : message));
    }

    // Ràng buộc vi phạm ở controller có @Validated (kiểm tra qua AOP), trả 400 thay vì rơi vào lỗi 500
    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ApiResponse<Void>> handleConstraintViolation(ConstraintViolationException ex) {
        String message = ex.getConstraintViolations().stream()
                .map(ConstraintViolation::getMessage)
                .collect(Collectors.joining(", "));
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(ApiResponse.fail(message.isBlank() ? "Tham số không hợp lệ" : message));
    }

    // Các lỗi dưới đây do request sai (thiếu tham số, sai kiểu, sai media type, body không đọc được).
    // Spring ném chúng trước khi gọi method controller, tức trước @PreAuthorize. Nếu không bắt riêng,
    // chúng rơi vào handleGeneral() và bị trả 500, trong khi đây là lỗi phía client.

    // Thiếu @RequestParam bắt buộc
    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<ApiResponse<Void>> handleMissingParam(MissingServletRequestParameterException ex) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(ApiResponse.fail("Thiếu tham số bắt buộc: " + ex.getParameterName()));
    }

    // Thiếu header bắt buộc (ví dụ Idempotency-Key), cookie hoặc giá trị binding khác của request
    @ExceptionHandler(ServletRequestBindingException.class)
    public ResponseEntity<ApiResponse<Void>> handleBinding(ServletRequestBindingException ex) {
        String message = ex instanceof MissingRequestHeaderException header
                ? "Thiếu header bắt buộc: " + header.getHeaderName()
                : "Request thiếu thông tin bắt buộc";
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(ApiResponse.fail(message));
    }

    // Tham số sai kiểu, ví dụ ngày không đúng định dạng yyyy-MM-dd hoặc chữ ở chỗ cần số
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ApiResponse<Void>> handleTypeMismatch(MethodArgumentTypeMismatchException ex) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(ApiResponse.fail("Tham số không đúng định dạng: " + ex.getName()));
    }

    // Thiếu phần file trong request multipart/form-data
    @ExceptionHandler(MissingServletRequestPartException.class)
    public ResponseEntity<ApiResponse<Void>> handleMissingPart(MissingServletRequestPartException ex) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(ApiResponse.fail("Thiếu tệp bắt buộc: " + ex.getRequestPartName()));
    }

    // Request multipart hỏng hoặc không phải multipart khi endpoint cần
    @ExceptionHandler(MultipartException.class)
    public ResponseEntity<ApiResponse<Void>> handleMultipart(MultipartException ex) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(ApiResponse.fail("Dữ liệu tải lên không hợp lệ"));
    }

    // Body JSON thiếu hoặc sai cú pháp, không chuyển được sang DTO
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ApiResponse<Void>> handleNotReadable(HttpMessageNotReadableException ex) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(ApiResponse.fail("Nội dung request không hợp lệ"));
    }

    // Gửi sai Content-Type, ví dụ JSON vào endpoint chỉ nhận multipart/form-data
    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    public ResponseEntity<ApiResponse<Void>> handleMediaType(HttpMediaTypeNotSupportedException ex) {
        return ResponseEntity.status(HttpStatus.UNSUPPORTED_MEDIA_TYPE)
                .body(ApiResponse.fail("Kiểu dữ liệu gửi lên không được hỗ trợ"));
    }

    // Gọi sai HTTP method, ví dụ GET vào endpoint chỉ nhận POST
    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ApiResponse<Void>> handleMethodNotSupported(HttpRequestMethodNotSupportedException ex) {
        return ResponseEntity.status(HttpStatus.METHOD_NOT_ALLOWED)
                .body(ApiResponse.fail("Phương thức " + ex.getMethod() + " không được hỗ trợ"));
    }

    // SQLState của PostgreSQL cho vi phạm ràng buộc duy nhất (unique_violation)
    private static final String SQL_STATE_UNIQUE_VIOLATION = "23505";

    // Lỗi trùng khóa duy nhất (ví dụ hai giao dịch cùng ghi một bản ghi trùng): trả 409 với message chung,
    // không trả chi tiết lỗi database. Lỗi toàn vẹn khác (khóa ngoại, NOT NULL, CHECK) vẫn đi nhánh 500 chung
    // để giữ errorId và log đầy đủ.
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ApiResponse<Void>> handleDataIntegrity(DataIntegrityViolationException ex) {
        if (isUniqueViolation(ex)) {
            log.warn("Vi phạm ràng buộc duy nhất: {}", ex.getMostSpecificCause().getMessage());
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(ApiResponse.fail("Dữ liệu vừa được thay đổi bởi thao tác khác, vui lòng thử lại."));
        }
        return handleGeneral(ex);
    }

    // Dò chuỗi nguyên nhân tới SQLException có SQLState 23505
    static boolean isUniqueViolation(Throwable throwable) {
        for (Throwable t = throwable; t != null; t = t.getCause() == t ? null : t.getCause()) {
            if (t instanceof SQLException sql && SQL_STATE_UNIQUE_VIOLATION.equals(sql.getSQLState())) {
                return true;
            }
        }
        return false;
    }

    // Lỗi không lường trước: không trả message gốc (có thể lộ tên bảng, câu SQL, đường dẫn).
    // Sinh mã lỗi ngắn, ghi log ERROR kèm stack trace để tra cứu theo mã lỗi người dùng báo lại.
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiResponse<Void>> handleGeneral(Exception ex) {
        String errorId = UUID.randomUUID().toString().substring(0, 8);
        log.error("Lỗi hệ thống errorId={}", errorId, ex);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(ApiResponse.fail("Lỗi hệ thống. Mã lỗi: " + errorId));
    }
}
