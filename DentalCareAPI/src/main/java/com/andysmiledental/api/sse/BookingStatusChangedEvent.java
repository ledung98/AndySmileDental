package com.andysmiledental.api.sse;

// type là loại sự kiện, bookingId xác định ca khám, newStatus là tên BookingStatus sau thao tác.
public record BookingStatusChangedEvent(String type, String bookingId, String newStatus) {
}
