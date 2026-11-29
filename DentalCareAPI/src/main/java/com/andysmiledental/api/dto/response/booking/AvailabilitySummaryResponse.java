package com.andysmiledental.api.dto.response.booking;

import lombok.*;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

/**
 * Tóm tắt lịch còn trống của một dịch vụ theo khoảng ngày, dùng cho dải ngày và lịch tháng ở luồng đặt lịch.
 * Chỉ trả số lượng theo ngày; khung giờ chi tiết của ngày đã chọn vẫn lấy qua API slots.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AvailabilitySummaryResponse {

    private LocalDate fromDate;
    private LocalDate toDate;

    // Khung còn trống sớm nhất trong khoảng, null nếu cả khoảng không còn khung nào
    private LocalDate earliestDate;
    private LocalTime earliestTime;

    // Ngày xa nhất phòng khám đã mở lịch đã duyệt cho dịch vụ này (kể cả khung đã đầy).
    // Ngày sau mốc này hiển thị "Chưa mở" thay vì "Hết chỗ".
    private LocalDate lastOpenDate;

    // Chỉ gồm các ngày còn ít nhất một khung trống, sắp xếp theo ngày
    private List<DayAvailability> days;

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class DayAvailability {
        private LocalDate workDate;
        // Số khung giờ còn chỗ và chưa qua giờ
        private int slotCount;
        // Số bác sĩ có ít nhất một khung còn chỗ
        private int doctorCount;
        private LocalTime earliestTime;
    }
}
