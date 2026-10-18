package com.andysmiledental.api.service.interfaces.admin;

import com.andysmiledental.api.dto.request.admin.CreateRoomRequest;
import com.andysmiledental.api.dto.request.admin.UpdateRoomRequest;
import com.andysmiledental.api.dto.response.PageResponse;
import com.andysmiledental.api.dto.response.admin.RoomResponse;

public interface IAdminRoomService {

    RoomResponse createRoom(CreateRoomRequest request);

    RoomResponse updateRoom(Integer roomId, UpdateRoomRequest request);

    void deleteRoom(Integer roomId);

    RoomResponse toggleActive(Integer roomId);

    RoomResponse getById(Integer roomId);

    PageResponse<RoomResponse> getAll(Integer departmentId, Boolean active, int page, int size);
}
