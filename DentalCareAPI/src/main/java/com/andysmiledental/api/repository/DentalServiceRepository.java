package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.DentalService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface DentalServiceRepository extends JpaRepository<DentalService, Integer> {

    // Tìm dịch vụ chưa bị xoá theo id
    @Query(value = "SELECT * FROM dental_service WHERE service_id = :serviceId AND is_deleted = false LIMIT 1", nativeQuery = true)
    Optional<DentalService> findByServiceIdAndDeletedFalse(@Param("serviceId") Integer serviceId);

    // Kiểm tra tên dịch vụ đã tồn tại trong cùng khoa chưa (dùng khi tạo mới)
    @Query(value = "SELECT COUNT(*) > 0 FROM dental_service WHERE service_name = :serviceName AND department_id = :departmentId AND is_deleted = false", nativeQuery = true)
    boolean existsByServiceNameAndDepartment_DepartmentIdAndDeletedFalse(@Param("serviceName") String serviceName, @Param("departmentId") Integer departmentId);

    // Kiểm tra tên dịch vụ trùng trong cùng khoa, bỏ qua bản ghi hiện tại (dùng khi update)
    @Query(value = "SELECT COUNT(*) > 0 FROM dental_service WHERE service_name = :name AND department_id = :departmentId AND is_deleted = false AND service_id <> :excludeId", nativeQuery = true)
    boolean existsByNameAndDepartmentExcludingId(@Param("name") String name, @Param("departmentId") Integer departmentId, @Param("excludeId") Integer excludeId);

    // Kiểm tra dịch vụ có đang có booking CONFIRMED(1) hoặc IN_PROGRESS(3) không (dùng khi vô hiệu hoá)
    @Query(value = "SELECT COUNT(*) > 0 FROM booking b JOIN doctor_schedule ds ON ds.doctor_schedule_id = b.doctor_schedule_id WHERE ds.service_id = :serviceId AND b.booking_status IN (1, 3)", nativeQuery = true)
    boolean existsActiveBookingByServiceId(@Param("serviceId") Integer serviceId);

    // Lấy danh sách dịch vụ có filter tên, khoa, loại dịch vụ, trạng thái active, phân trang
    @Query(value = "SELECT s.* FROM dental_service s " +
            "WHERE s.is_deleted = false " +
            "AND (:name IS NULL OR s.service_name ILIKE CONCAT('%', :name, '%')) " +
            "AND (:departmentId IS NULL OR s.department_id = :departmentId) " +
            "AND (:serviceType IS NULL OR s.service_type = :serviceType) " +
            "AND (:isActive IS NULL OR s.is_active = :isActive) " +
            "ORDER BY s.created_at DESC",
            countQuery = "SELECT COUNT(*) FROM dental_service s " +
            "WHERE s.is_deleted = false " +
            "AND (:name IS NULL OR s.service_name ILIKE CONCAT('%', :name, '%')) " +
            "AND (:departmentId IS NULL OR s.department_id = :departmentId) " +
            "AND (:serviceType IS NULL OR s.service_type = :serviceType) " +
            "AND (:isActive IS NULL OR s.is_active = :isActive)",
            nativeQuery = true)
    Page<DentalService> findAllWithFilter(
            @Param("name") String name,
            @Param("departmentId") Integer departmentId,
            @Param("serviceType") Integer serviceType,
            @Param("isActive") Boolean isActive,
            Pageable pageable);

    // Lấy tất cả dịch vụ đang active và chưa xoá
    @Query("SELECT s FROM DentalService s JOIN FETCH s.department WHERE s.active = true AND s.deleted = false ORDER BY s.serviceName ASC")
    List<DentalService> findAllActiveServices();
}

