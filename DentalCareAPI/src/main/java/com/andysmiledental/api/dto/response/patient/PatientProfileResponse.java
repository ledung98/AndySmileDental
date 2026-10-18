package com.andysmiledental.api.dto.response.patient;

import lombok.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class PatientProfileResponse {

    private String patientProfileId;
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

    private Integer relationshipType;
    private boolean self;
    private boolean defaultProfile;
    private boolean deleted;

    private String streetAddress;
    private Integer wardId;
    private String wardName;
    private Integer nationId;
    private String nationName;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}

