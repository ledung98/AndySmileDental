package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.Staff;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface StaffRepository extends JpaRepository<Staff, String> {

    // Kiểm tra khoa có đang có bác sĩ active không (dùng cho xoá/vô hiệu hoá department)
    @Query(value = "SELECT COUNT(*) > 0 FROM staff WHERE department_id = :departmentId AND is_active = true AND is_deleted = false", nativeQuery = true)
    boolean existsActiveStaffByDepartmentId(@Param("departmentId") Integer departmentId);

    // Kiểm tra khoa có đang có trưởng khoa không
    @Query(value = "SELECT COUNT(*) > 0 FROM staff WHERE department_id = :departmentId AND is_head_of_department = true AND is_deleted = false", nativeQuery = true)
    boolean existsHeadOfDepartmentByDepartmentId(@Param("departmentId") Integer departmentId);

    // Kiểm tra phone đã tồn tại trong staff chưa (trừ staffId hiện tại khi update)
    @Query(value = "SELECT COUNT(*) > 0 FROM staff WHERE phone_number = :phoneNumber AND staff_id <> :excludeId AND is_deleted = false", nativeQuery = true)
    boolean existsByPhoneNumberExcludingId(@Param("phoneNumber") String phoneNumber, @Param("excludeId") String excludeId);

    // Kiểm tra email đã tồn tại trong staff chưa (trừ staffId hiện tại khi update)
    @Query(value = "SELECT COUNT(*) > 0 FROM staff WHERE email = :email AND staff_id <> :excludeId AND is_deleted = false", nativeQuery = true)
    boolean existsByEmailExcludingId(@Param("email") String email, @Param("excludeId") String excludeId);

    // Kiểm tra identityNumber đã tồn tại chưa (trừ staffId hiện tại khi update)
    @Query(value = "SELECT COUNT(*) > 0 FROM staff WHERE identity_number = :identityNumber AND staff_id <> :excludeId AND is_deleted = false", nativeQuery = true)
    boolean existsByIdentityNumberExcludingId(@Param("identityNumber") String identityNumber, @Param("excludeId") String excludeId);

    // Tìm staff theo phone (kiểm tra trùng khi tạo mới)
    @Query(value = "SELECT COUNT(*) > 0 FROM staff WHERE phone_number = :phoneNumber AND is_deleted = false", nativeQuery = true)
    boolean existsByPhoneNumberAndDeletedFalse(@Param("phoneNumber") String phoneNumber);

    // Tìm staff theo email (kiểm tra trùng khi tạo mới)
    @Query(value = "SELECT COUNT(*) > 0 FROM staff WHERE email = :email AND is_deleted = false", nativeQuery = true)
    boolean existsByEmailAndDeletedFalse(@Param("email") String email);

    // Tìm staff theo identityNumber (kiểm tra trùng khi tạo mới)
    @Query(value = "SELECT COUNT(*) > 0 FROM staff WHERE identity_number = :identityNumber AND is_deleted = false", nativeQuery = true)
    boolean existsByIdentityNumberAndDeletedFalse(@Param("identityNumber") String identityNumber);

    // Tìm 1 staff chưa xoá theo id
    @Query(value = "SELECT * FROM staff WHERE staff_id = :staffId AND is_deleted = false LIMIT 1", nativeQuery = true)
    Optional<Staff> findByStaffIdAndDeletedFalse(@Param("staffId") String staffId);

    // Lấy danh sách bác sĩ đang active cho trang public (landing page) — không phân trang, ưu tiên nhiều kinh nghiệm trước
    @Query(value = "SELECT * FROM staff WHERE staff_type = :staffType AND is_active = true AND is_deleted = false ORDER BY experience_years DESC", nativeQuery = true)
    List<Staff> findByStaffTypeAndActiveTrueAndDeletedFalseOrderByExperienceYearsDesc(@Param("staffType") Integer staffType);

    // Tìm staff đang là trưởng khoa trong một department, loại trừ 1 staffId — dùng khi chỉ định trưởng khoa mới
    @Query(value = "SELECT * FROM staff WHERE department_id = :departmentId AND is_head_of_department = true AND is_deleted = false AND staff_id <> :excludeStaffId", nativeQuery = true)
    List<Staff> findCurrentHeadsOfDepartment(@Param("departmentId") Integer departmentId, @Param("excludeStaffId") String excludeStaffId);

    // Tìm tất cả staff đang là trưởng khoa trong một department — dùng khi xoá trưởng khoa, không cần loại trừ ai
    @Query(value = "SELECT * FROM staff WHERE department_id = :departmentId AND is_head_of_department = true AND is_deleted = false", nativeQuery = true)
    List<Staff> findAllHeadsOfDepartment(@Param("departmentId") Integer departmentId);

    // Tìm bác sĩ theo slug công khai (B58/B59 trang tiểu sử bác sĩ) — chỉ lấy bác sĩ đang active, chưa xoá
    Optional<Staff> findByProfileSlugAndActiveTrueAndDeletedFalse(String profileSlug);

    // Kiểm tra slug hồ sơ đã có ai dùng chưa, tính cả nhân viên đã xoá vì cột profile_slug là UNIQUE toàn bảng
    boolean existsByProfileSlug(String profileSlug);

    // Danh sách nhân viên đang làm việc để chọn tác giả và bác sĩ thẩm định bài viết
    List<Staff> findByActiveTrueAndDeletedFalseOrderByFullNameAsc();

    // Lấy danh sách staff có filter: tên, staffType, departmentId, isActive — phân trang
    @Query(value = """
        SELECT s.* FROM staff s
        LEFT JOIN department d ON d.department_id = s.department_id
        WHERE s.is_deleted = false
          AND (:fullName IS NULL OR s.full_name ILIKE CONCAT('%', :fullName, '%'))
          AND (:staffType IS NULL OR s.staff_type = :staffType)
          AND (:departmentId IS NULL OR d.department_id = :departmentId)
          AND (:isActive IS NULL OR s.is_active = :isActive)
        ORDER BY s.created_at DESC
        """,
        countQuery = """
        SELECT COUNT(*) FROM staff s
        LEFT JOIN department d ON d.department_id = s.department_id
        WHERE s.is_deleted = false
          AND (:fullName IS NULL OR s.full_name ILIKE CONCAT('%', :fullName, '%'))
          AND (:staffType IS NULL OR s.staff_type = :staffType)
          AND (:departmentId IS NULL OR d.department_id = :departmentId)
          AND (:isActive IS NULL OR s.is_active = :isActive)
        """,
        nativeQuery = true)
    Page<Staff> findAllWithFilter(
            @Param("fullName") String fullName,
            @Param("staffType") Integer staffType,
            @Param("departmentId") Integer departmentId,
            @Param("isActive") Boolean isActive,
            Pageable pageable);
}

