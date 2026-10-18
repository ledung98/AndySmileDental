package com.andysmiledental.api.dto.response.admin;

import com.andysmiledental.api.dto.response.booking.BookingResponse;
import com.fasterxml.jackson.annotation.JsonFormat;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

// Response chi tiết bệnh nhân — dùng cho trang /admin/patients/:patientId và /receptionist/patients/:patientId
// Chứa đủ thông tin cá nhân, trạng thái tài khoản và danh sách booking gần nhất
@Getter
@Builder
public class PatientDetailResponse {

    // Thông tin cơ bản của patient
    private String patientId;
    private String patientCode;
    private String fullName;
    private String phoneNumber;
    private String email;
    private String identityNumber;
    private Integer gender;
    private LocalDate dateOfBirth;
    private String bloodType;
    private String allergyNote;
    private String medicalHistory;

    @JsonFormat(pattern = "yyyy-MM-dd HH:mm:ss")
    private LocalDateTime createdAt;

    // Thông tin tài khoản liên kết
    private String accountId;
    private boolean accountLocked;
    private boolean accountActive;

    // Số lần bỏ hẹn hiện tại (reset về 0 mỗi lần admin mở khoá)
    private Integer noshowCount;
    // Số lần bỏ hẹn liên tiếp (reset về 0 khi mở khoá, dùng để xật trạng thái khoá tự động)
    private Integer consecutiveNoshowCount;
    // Tổng số lần admin đã mở khoá do no-show (không reset, lưu lịch sử)
    private Integer noshowUnlockCount;
    // Số lần bệnh nhân tự huỷ lịch
    private Integer cancelCount;

    // 10 booking gần nhất của bệnh nhân
    private List<BookingResponse> recentBookings;
}
