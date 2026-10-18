package com.andysmiledental.api.dto.response.admin;

import com.andysmiledental.api.entity.Room;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class RoomResponse {

    private Integer roomId;
    private Integer departmentId;
    private String departmentName;
    private String roomName;
    private String description;
    private boolean active;

    // Map từ entity Room sang RoomResponse
    public static RoomResponse from(Room room) {
        return RoomResponse.builder()
                .roomId(room.getRoomId())
                .departmentId(room.getDepartment().getDepartmentId())
                .departmentName(room.getDepartment().getDepartmentName())
                .roomName(room.getRoomName())
                .description(room.getDescription())
                .active(room.isActive())
                .build();
    }
}

