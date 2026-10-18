package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.Room;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface RoomRepository extends JpaRepository<Room, Integer> {

    // Kiểm tra tên phòng đã tồn tại trong cùng khoa chưa (dùng khi tạo mới)
    boolean existsByDepartment_DepartmentIdAndRoomNameAndDeletedFalse(
            Integer departmentId, String roomName);

    // Kiểm tra tên phòng đã tồn tại trong cùng khoa chưa, loại trừ chính nó (dùng khi sửa)
    boolean existsByDepartment_DepartmentIdAndRoomNameAndDeletedFalseAndRoomIdNot(
            Integer departmentId, String roomName, Integer roomId);

    // Lấy danh sách phòng có filter theo khoa, trạng thái active, phân trang
    @Query("""
            SELECT r FROM Room r
            JOIN FETCH r.department d
            WHERE r.deleted = false
              AND (:departmentId IS NULL OR d.departmentId = :departmentId)
              AND (:active IS NULL OR r.active = :active)
            ORDER BY d.departmentName ASC, r.roomName ASC
            """)
    Page<Room> findAllWithFilter(
            @Param("departmentId") Integer departmentId,
            @Param("active") Boolean active,
            Pageable pageable);

    // Kiểm tra phòng đang có booking CONFIRMED(1) hoặc IN_PROGRESS(3) không
    @Query(value = """
            SELECT COUNT(*) > 0 FROM doctor_schedule ds
            WHERE ds.room_id = :roomId
              AND ds.status = 0
              AND EXISTS (
                  SELECT 1 FROM booking b
                  WHERE b.doctor_schedule_id = ds.doctor_schedule_id
                    AND b.booking_status IN (1, 3)
              )
            """, nativeQuery = true)
    boolean hasActiveBooking(@Param("roomId") Integer roomId);
}

