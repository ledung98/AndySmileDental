package com.andysmiledental.api.dto.response.receptionist;

import lombok.Builder;
import lombok.Getter;

import java.time.LocalDate;

/**
 * Kết quả tìm kiếm bệnh nhân theo tên/SĐT/mã bệnh nhân.
 * Trả về đủ thông tin để lễ tân xác nhận đúng người trước khi tạo booking.
 * patientProfileId là profile SELF của bệnh nhân, dùng để tạo booking luôn.
 */
@Getter
@Builder
public class WalkInPatientSearchResult {

    private String patientId;
    private String patientCode;
    private String fullName;
    private String phoneNumber;
    private Integer gender;
    private LocalDate dateOfBirth;
    private String allergyNote;

    // Profile SELF của bệnh nhân này, lễ tân dùng để tạo booking ngay
    private String patientProfileId;

    // true nếu bệnh nhân đã có tài khoản trên hệ thống
    private boolean hasAccount;
}
