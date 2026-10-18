package com.andysmiledental.api.service.impl.admin;

import com.andysmiledental.api.dto.request.admin.CreateRoomRequest;
import com.andysmiledental.api.dto.request.admin.UpdateRoomRequest;
import com.andysmiledental.api.dto.response.PageResponse;
import com.andysmiledental.api.dto.response.admin.RoomResponse;
import com.andysmiledental.api.entity.Department;
import com.andysmiledental.api.entity.Room;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.DepartmentRepository;
import com.andysmiledental.api.repository.RoomRepository;
import com.andysmiledental.api.service.interfaces.admin.IAdminRoomService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AdminRoomServiceImpl implements IAdminRoomService {

    private final RoomRepository roomRepository;
    private final DepartmentRepository departmentRepository;

    // Tạo phòng mới: kiểm tra khoa tồn tại, kiểm tra tên phòng trùng trong khoa
    @Override
    @Transactional
    public RoomResponse createRoom(CreateRoomRequest request) {
        Department department = departmentRepository.findByDepartmentIdAndDeletedFalse(request.getDepartmentId())
                .orElseThrow(() -> new NotFoundException("Khoa không tồn tại"));

        if (roomRepository.existsByDepartment_DepartmentIdAndRoomNameAndDeletedFalse(
                request.getDepartmentId(), request.getRoomName())) {
            throw new ConflictException("Tên phòng đã tồn tại trong khoa này");
        }

        Room room = Room.builder()
                .department(department)
                .roomName(request.getRoomName())
                .description(request.getDescription())
                .active(true)
                .deleted(false)
                .build();

        return RoomResponse.from(roomRepository.save(room));
    }

    // Cập nhật thông tin phòng: kiểm tra phòng tồn tại, kiểm tra tên trùng (loại trừ chính nó)
    @Override
    @Transactional
    public RoomResponse updateRoom(Integer roomId, UpdateRoomRequest request) {
        Room room = getRoomOrThrow(roomId);

        Department department = departmentRepository.findByDepartmentIdAndDeletedFalse(request.getDepartmentId())
                .orElseThrow(() -> new NotFoundException("Khoa không tồn tại"));

        if (roomRepository.existsByDepartment_DepartmentIdAndRoomNameAndDeletedFalseAndRoomIdNot(
                request.getDepartmentId(), request.getRoomName(), roomId)) {
            throw new ConflictException("Tên phòng đã tồn tại trong khoa này");
        }

        room.setDepartment(department);
        room.setRoomName(request.getRoomName());
        room.setDescription(request.getDescription());

        return RoomResponse.from(roomRepository.save(room));
    }

    // Xoá mềm phòng: không được xoá nếu đang có booking active
    @Override
    @Transactional
    public void deleteRoom(Integer roomId) {
        Room room = getRoomOrThrow(roomId);

        if (roomRepository.hasActiveBooking(roomId)) {
            throw new BadRequestException("Không thể xoá phòng đang có lịch khám active");
        }

        room.setDeleted(true);
        room.setActive(false);
        roomRepository.save(room);
    }

    // Bật/tắt trạng thái active của phòng: không được vô hiệu hoá nếu đang có booking active
    @Override
    @Transactional
    public RoomResponse toggleActive(Integer roomId) {
        Room room = getRoomOrThrow(roomId);

        if (room.isActive() && roomRepository.hasActiveBooking(roomId)) {
            throw new BadRequestException("Không thể vô hiệu hoá phòng đang có lịch khám active");
        }

        room.setActive(!room.isActive());
        return RoomResponse.from(roomRepository.save(room));
    }

    // Lấy chi tiết một phòng theo ID
    @Override
    public RoomResponse getById(Integer roomId) {
        return RoomResponse.from(getRoomOrThrow(roomId));
    }

    // Lấy danh sách phòng có filter theo khoa, trạng thái, phân trang
    @Override
    public PageResponse<RoomResponse> getAll(Integer departmentId, Boolean active, int page, int size) {
        Page<Room> rooms = roomRepository.findAllWithFilter(
                departmentId, active, PageRequest.of(page, size));
        return PageResponse.from(rooms.map(RoomResponse::from));
    }

    // Lấy phòng theo ID, throw NotFoundException nếu không tìm thấy hoặc đã xoá
    private Room getRoomOrThrow(Integer roomId) {
        return roomRepository.findById(roomId)
                .filter(r -> !r.isDeleted())
                .orElseThrow(() -> new NotFoundException("Phòng không tồn tại"));
    }
}

