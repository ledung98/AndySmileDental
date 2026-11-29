package com.andysmiledental.api.dto.request.doctor;

import lombok.Getter;
import lombok.Setter;

import java.util.List;

/* Request lưu toàn bộ sơ đồ răng của 1 buổi khám */
@Getter @Setter
public class ToothRecordRequest {

    /* Danh sách từng răng cần lưu */
    private List<ToothEntry> teeth;

    /* Lý do bổ sung, bắt buộc khi ca đã hoàn thành chuyên môn */
    private String reason;

    @Getter @Setter
    public static class ToothEntry {

        /* Số răng theo FDI */
        private Short toothNumber;

        /* Tên tình trạng, phải khớp với enum ToothCondition */
        private String condition;

        /* Ghi chú tùy chọn của bác sĩ */
        private String notes;
    }
}
