package com.andysmiledental.api.dto.response.booking;

import lombok.*;

/**
 * Response trả về thông tin bác sĩ có slot khả dụng cho bệnh nhân chọn ở bước 2 booking flow.
 * Chỉ hiển thị bác sĩ có ít nhất 1 slot confirm_status=CONFIRMED, status=AVAILABLE, current_slots < max_slots.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AvailableDoctorResponse {

    private String staffId;
    private String fullName;

    // Học vị: 0=BS 1=CKI 2=CKII 3=ThS 4=TS 5=GS
    private Integer degree;

    private String avatarUrl;
    private String departmentName;
    private Integer experienceYears;

    // Số slot còn chỗ của bác sĩ này trong ngày được chọn
    private long availableSlotCount;
}

