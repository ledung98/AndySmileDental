package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.Rating;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface RatingRepository extends JpaRepository<Rating, String> {

    // Lấy điểm đánh giá trung bình toàn thời gian theo danh sách bác sĩ để hiển thị badge dashboard.
    @Query("""
        SELECT r.doctor.staffId, AVG(r.ratingScore)
        FROM Rating r
        WHERE r.doctor.staffId IN :staffIds
        GROUP BY r.doctor.staffId
        """)
    List<Object[]> findAverageRatingsByDoctorIds(@Param("staffIds") List<String> staffIds);

    // Kiểm tra booking đã được rating chưa
    boolean existsByBookingBookingId(String bookingId);

    // Lấy top bác sĩ theo rating trung bình trong tháng, chỉ lấy bác sĩ có ít nhất 1 rating
    @Query("""
        SELECT r.doctor.staffId, r.doctor.fullName, r.doctor.avatarUrl,
               AVG(r.ratingScore), COUNT(r)
        FROM Rating r
        WHERE EXTRACT(MONTH FROM r.createdAt) = :month AND EXTRACT(YEAR FROM r.createdAt) = :year
        GROUP BY r.doctor.staffId, r.doctor.fullName, r.doctor.avatarUrl
        HAVING COUNT(r) >= 1
        ORDER BY AVG(r.ratingScore) DESC
        """)
    List<Object[]> findTopDoctorsByRating(@Param("month") int month, @Param("year") int year);

    // Thống kê rating trung bình theo khoa trong tháng (trả về [departmentName, avgScore])
    @Query("""
        SELECT r.doctor.department.departmentName, AVG(r.ratingScore)
        FROM Rating r
        WHERE r.doctor.department IS NOT NULL
          AND EXTRACT(MONTH FROM r.createdAt) = :month
          AND EXTRACT(YEAR FROM r.createdAt) = :year
        GROUP BY r.doctor.department.departmentName
        """)
    List<Object[]> avgRatingByDepartment(@Param("month") int month, @Param("year") int year);


}

