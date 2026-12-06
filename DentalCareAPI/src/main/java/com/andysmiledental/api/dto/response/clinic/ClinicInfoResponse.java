package com.andysmiledental.api.dto.response.clinic;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.util.List;

/*
 * Thông tin liên hệ công khai của phòng khám, đọc từ system_config (các key clinic_*).
 * Key chưa khai báo thì trường tương ứng là null, FE tự ẩn dòng đó.
 */
@Getter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class ClinicInfoResponse {

    private String name;
    private String phone;
    private String email;
    private String address;
    // Mỗi phần tử là một dòng giờ làm, ví dụ "Thứ 2 – Thứ 7: 8:00 – 20:00"
    private List<String> workingHours;
    private String mapUrl;
}
