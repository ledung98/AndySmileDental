package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.Department;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface DepartmentRepository extends JpaRepository<Department, Integer> {

    // Tìm department chưa bị xoá theo id
    @Query(value = "SELECT * FROM department WHERE department_id = :departmentId AND is_deleted = false LIMIT 1", nativeQuery = true)
    Optional<Department> findByDepartmentIdAndDeletedFalse(@Param("departmentId") Integer departmentId);

    // Kiểm tra tên khoa đã tồn tại chưa (bỏ qua bản ghi hiện tại khi update)
    @Query(value = "SELECT COUNT(*) > 0 FROM department WHERE department_name = :name AND is_deleted = false AND department_id <> :excludeId", nativeQuery = true)
    boolean existsByNameExcludingId(@Param("name") String name, @Param("excludeId") Integer excludeId);

    // Kiểm tra tên khoa đã tồn tại chưa (dùng khi tạo mới)
    @Query(value = "SELECT COUNT(*) > 0 FROM department WHERE department_name = :name AND is_deleted = false", nativeQuery = true)
    boolean existsByDepartmentNameAndDeletedFalse(@Param("name") String departmentName);

    // Lấy danh sách department có filter tên, trạng thái active, phân trang
    @Query(value = """
            SELECT * FROM department
            WHERE is_deleted = false
              AND (CAST(:name AS text) IS NULL OR department_name ILIKE '%' || :name || '%')
              AND (CAST(:isActive AS boolean) IS NULL OR is_active = CAST(:isActive AS boolean))
            ORDER BY created_at DESC
            """,
            countQuery = """
            SELECT COUNT(*) FROM department
            WHERE is_deleted = false
              AND (CAST(:name AS text) IS NULL OR department_name ILIKE '%' || :name || '%')
              AND (CAST(:isActive AS boolean) IS NULL OR is_active = CAST(:isActive AS boolean))
            """,
            nativeQuery = true)
    Page<Department> findAllWithFilter(
            @Param("name") String name,
            @Param("isActive") Boolean isActive,
            Pageable pageable);
}

