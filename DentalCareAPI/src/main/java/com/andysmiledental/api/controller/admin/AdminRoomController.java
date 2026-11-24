package com.andysmiledental.api.controller.admin;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import com.andysmiledental.api.dto.request.admin.CreateRoomRequest;
import com.andysmiledental.api.dto.request.admin.UpdateRoomRequest;
import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.PageResponse;
import com.andysmiledental.api.dto.response.admin.RoomResponse;
import com.andysmiledental.api.service.interfaces.admin.IAdminRoomService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/rooms")
@RequiredArgsConstructor
public class AdminRoomController {

    private final IAdminRoomService roomService;

    // Lấy danh sách phòng với filter khoa, trạng thái, phân trang
    // Cho phép cả DOCTOR đọc để hiển thị dropdown chọn phòng khi tạo slot lịch (chỉ đọc, không chỉnh sửa)
    @PreAuthorize("hasAnyRole('ADMIN', 'DOCTOR')")
    @GetMapping
    public ResponseEntity<ApiResponse<PageResponse<RoomResponse>>> getAll(
            @RequestParam(required = false) Integer departmentId,
            @RequestParam(required = false) Boolean active,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") @Min(value = 1, message = "size tối thiểu là 1") @Max(value = 100, message = "size tối đa là 100") int size) {
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách phòng thành công",
                roomService.getAll(departmentId, active, page, size)));
    }

    // Lấy chi tiết một phòng theo ID — cho phép cả DOCTOR đọc (chỉ đọc)
    @PreAuthorize("hasAnyRole('ADMIN', 'DOCTOR')")
    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<RoomResponse>> getById(@PathVariable Integer id) {
        return ResponseEntity.ok(ApiResponse.success("Lấy thông tin phòng thành công",
                roomService.getById(id)));
    }

    // Tạo phòng mới — chỉ ADMIN
    @PreAuthorize("hasRole('ADMIN')")
    @PostMapping
    public ResponseEntity<ApiResponse<RoomResponse>> create(
            @Valid @RequestBody CreateRoomRequest request) {
        return ResponseEntity.ok(ApiResponse.success("Tạo phòng thành công",
                roomService.createRoom(request)));
    }

    // Cập nhật thông tin phòng — chỉ ADMIN
    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<RoomResponse>> update(
            @PathVariable Integer id,
            @Valid @RequestBody UpdateRoomRequest request) {
        return ResponseEntity.ok(ApiResponse.success("Cập nhật phòng thành công",
                roomService.updateRoom(id, request)));
    }

    // Xoá mềm phòng — chỉ ADMIN
    @PreAuthorize("hasRole('ADMIN')")
    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable Integer id) {
        roomService.deleteRoom(id);
        return ResponseEntity.ok(ApiResponse.success("Xoá phòng thành công", null));
    }

    // Bật/tắt trạng thái active của phòng — chỉ ADMIN
    @PreAuthorize("hasRole('ADMIN')")
    @PatchMapping("/{id}/toggle-active")
    public ResponseEntity<ApiResponse<RoomResponse>> toggleActive(@PathVariable Integer id) {
        return ResponseEntity.ok(ApiResponse.success("Cập nhật trạng thái phòng thành công",
                roomService.toggleActive(id)));
    }
}

