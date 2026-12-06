package com.andysmiledental.api.dto.response.receptionist;

import java.time.LocalTime;
import java.util.List;

public record RescheduleBoardResponse(
        BookingInfo booking,
        SlotInfo suggestion,
        List<SlotInfo> currentDoctorSlots,
        List<OtherDoctor> otherDoctors) {

    public record BookingInfo(String bookingId, String patientName, Integer serviceId,
                              String serviceName, String doctorStaffId, String doctorName,
                              String currentScheduleId, LocalTime startTime, LocalTime endTime,
                              int lateMinutes) { }

    public record SlotInfo(String doctorScheduleId, String doctorStaffId, String doctorName,
                           LocalTime startTime, LocalTime endTime, String serviceName,
                           long booked, Integer maxSlots, String state, boolean selectable,
                           boolean extendable) { }

    public record OtherSlotInfo(String doctorScheduleId, String doctorStaffId, String doctorName,
                                LocalTime startTime, LocalTime endTime, String serviceName,
                                long booked, Integer maxSlots, String state, boolean selectable) { }

    public record OtherDoctor(String doctorStaffId, String doctorName,
                              List<OtherSlotInfo> slots) { }
}
