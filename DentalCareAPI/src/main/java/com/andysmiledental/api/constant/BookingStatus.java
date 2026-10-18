package com.andysmiledental.api.constant;

public enum BookingStatus {
    // Ordinal 0: không dùng nữa, giữ để không lệch thứ tự DB
    PENDING,
    // Ordinal 1: đặt lịch thành công (online hoặc walk-in thông thường)
    BOOKED,
    // Ordinal 2: lễ tân xác nhận bệnh nhân đã đến
    CHECKED_IN,
    // Ordinal 3: đang khám, tự động chuyển khi bác sĩ tạo MedicalRecord
    IN_PROGRESS,
    // Ordinal 4: bác sĩ hoàn thành khám
    DONE,
    // Ordinal 5: lịch bị huỷ
    CANCELLED,
    // Ordinal 6: bệnh nhân không đến, đánh dấu thủ công bởi lễ tân hoặc admin
    NO_SHOW,
    // Ordinal 7: chờ thu tiền sau khi bác sĩ chốt invoice
    WAITING_PAYMENT
}
