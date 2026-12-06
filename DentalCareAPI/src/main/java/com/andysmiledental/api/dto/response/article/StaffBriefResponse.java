package com.andysmiledental.api.dto.response.article;

import com.andysmiledental.api.entity.Staff;
import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

/* Thông tin rút gọn của nhân viên để hiện tác giả và bác sĩ thẩm định; không lộ dữ liệu tài khoản */
@Getter
@NoArgsConstructor @AllArgsConstructor
@Builder
@JsonInclude(JsonInclude.Include.NON_NULL)
public class StaffBriefResponse {

    private String staffId;
    private String fullName;
    private Integer staffType;
    private String avatarUrl;
    private String profileSlug;
    private String specialization;

    // Chuyển Staff sang bản rút gọn; null giữ nguyên null
    public static StaffBriefResponse from(Staff staff) {
        if (staff == null) return null;
        return StaffBriefResponse.builder()
                .staffId(staff.getStaffId())
                .fullName(staff.getFullName())
                .staffType(staff.getStaffType())
                .avatarUrl(staff.getAvatarUrl())
                .profileSlug(staff.getProfileSlug())
                .specialization(staff.getSpecialization())
                .build();
    }
}
