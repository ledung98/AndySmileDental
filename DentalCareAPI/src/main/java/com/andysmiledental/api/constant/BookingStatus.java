package com.andysmiledental.api.constant;

public enum BookingStatus {
    // Ordinal 0: không dùng nữa, giữ để không lệch thứ tự DB
    PENDING,
    // Ordinal 1: đặt lịch thành công (online hoặc walk-in thông thường)
    BOOKED,
    // Ordinal 2: lễ tân xác nhận bệnh nhân đã đến
    CHECKED_IN,
    // Ordinal 3: bác sĩ tiếp nhận booking đã CHECKED_IN
    IN_PROGRESS,
    // Ordinal 4: bác sĩ hoàn thành khám
    DONE,
    // Ordinal 5: lịch bị huỷ
    CANCELLED,
    // Ordinal 6: bệnh nhân không đến, được scheduler ghi nhận khi booking đã quá ngày
    NO_SHOW,
    // Ordinal 7: chờ thu tiền sau khi bác sĩ chốt invoice
    WAITING_PAYMENT
}
