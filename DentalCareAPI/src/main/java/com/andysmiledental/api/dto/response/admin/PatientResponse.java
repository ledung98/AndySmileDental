package com.andysmiledental.api.dto.response.admin;

import com.fasterxml.jackson.annotation.JsonFormat;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Getter
@Builder
public class PatientResponse {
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
    private boolean deleted;

    // Thông tin account liên kết (nếu có)
    private String accountId;
    private boolean accountLocked;
    private boolean accountActive;
    private Integer noshowCount;
    private Integer cancelCount;

    @JsonFormat(pattern = "yyyy-MM-dd HH:mm:ss")
    private LocalDateTime createdAt;
}

