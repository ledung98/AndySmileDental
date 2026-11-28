package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.DoctorSchedule;
import com.andysmiledental.api.entity.MedicalRecord;
import com.andysmiledental.api.entity.ServiceOrder;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Truy vấn chỉ đọc cho dashboard bác sĩ bản v2: khung giờ trong ngày, việc còn dở và chỉ số cá nhân của tháng.
 * Mọi truy vấn đều lọc theo staffId của bác sĩ đang đăng nhập.
 */
public interface DoctorDashboardInsightRepository extends Repository<Booking, String> {

    // Các khung giờ đã duyệt (confirmStatus 2), đang hoạt động, chưa huỷ (status 3) của bác sĩ trong ngày, theo giờ bắt đầu
    @Query("""
        SELECT ds FROM DoctorSchedule ds
        WHERE ds.doctor.staffId = :staffId
          AND ds.workDate = :workDate
          AND ds.active = true
          AND ds.confirmStatus = 2
          AND ds.status <> 3
        ORDER BY ds.startTime ASC
        """)
    List<DoctorSchedule> findDoctorSlotsOnDate(@Param("staffId") String staffId, @Param("workDate") LocalDate workDate);

    // Phiếu khám của bác sĩ đã mở nhưng chưa có chẩn đoán xác định và kết luận chuyên môn, ca đang khám hoặc đã xong
    @Query("""
        SELECT mr FROM MedicalRecord mr
        JOIN FETCH mr.booking b
        JOIN FETCH b.patientProfile pp
        JOIN FETCH pp.patient
        WHERE mr.doctor.staffId = :staffId
          AND b.bookingStatus IN (3, 4, 7)
          AND (mr.finalDiagnosis IS NULL OR TRIM(mr.finalDiagnosis) = '')
          AND (mr.professionalConclusion IS NULL OR TRIM(mr.professionalConclusion) = '')
          AND mr.createdAt >= :since
        ORDER BY mr.createdAt DESC
        """)
    List<MedicalRecord> findRecordsWithoutConclusion(@Param("staffId") String staffId, @Param("since") LocalDateTime since);

    // Phiếu chỉ định còn nháp (status 0) của các ca đang khám, chưa gửi sang quầy
    @Query("""
        SELECT so FROM ServiceOrder so
        JOIN FETCH so.booking b
        JOIN FETCH b.patientProfile pp
        JOIN FETCH pp.patient
        WHERE so.doctor.staffId = :staffId
          AND so.status = 0
          AND b.bookingStatus = 3
          AND so.updatedAt >= :since
        ORDER BY so.updatedAt DESC
        """)
    List<ServiceOrder> findDraftServiceOrders(@Param("staffId") String staffId, @Param("since") LocalDateTime since);

    // Ca thu trước thủ thuật đã thanh toán (Invoice PAID) nhưng booking vẫn đang khám, bác sĩ chưa bấm Hoàn thành
    @Query("""
        SELECT DISTINCT b FROM Invoice i
        JOIN i.booking b
        JOIN FETCH b.patientProfile pp
        JOIN FETCH pp.patient
        JOIN b.doctorSchedule ds
        WHERE ds.doctor.staffId = :staffId
          AND i.status = 2
          AND i.collectionFlow = com.andysmiledental.api.constant.InvoiceCollectionFlow.PRE_PROCEDURE
          AND b.bookingStatus = 3
        """)
    List<Booking> findPaidButNotCompleted(@Param("staffId") String staffId);

    // Mốc bắt đầu khám và hoàn tất chuyên môn của các ca DONE trong khoảng ngày, dùng tính thời gian khám trung bình
    @Query("""
        SELECT b.inProgressAt, COALESCE(b.clinicalCompletedAt, b.completedAt) FROM Booking b
        JOIN b.doctorSchedule ds
        WHERE ds.doctor.staffId = :staffId
          AND ds.workDate >= :fromDate
          AND ds.workDate < :toDate
          AND b.bookingStatus = 4
          AND b.inProgressAt IS NOT NULL
        """)
    List<Object[]> findExamTimestamps(@Param("staffId") String staffId,
                                      @Param("fromDate") LocalDate fromDate,
                                      @Param("toDate") LocalDate toDate);

    // Điểm đánh giá trung bình và số lượt đánh giá bác sĩ nhận trong khoảng thời gian: [avg, count]
    @Query("""
        SELECT AVG(r.ratingScore), COUNT(r) FROM Rating r
        WHERE r.doctor.staffId = :staffId
          AND r.createdAt >= :fromTime
          AND r.createdAt < :toTime
        """)
    List<Object[]> summarizeRatings(@Param("staffId") String staffId,
                                    @Param("fromTime") LocalDateTime fromTime,
                                    @Param("toTime") LocalDateTime toTime);

    // Đếm lịch theo trạng thái trong khoảng ngày khám của bác sĩ: [bookingStatus, count]
    @Query("""
        SELECT b.bookingStatus, COUNT(b) FROM Booking b
        JOIN b.doctorSchedule ds
        WHERE ds.doctor.staffId = :staffId
          AND ds.workDate >= :fromDate
          AND ds.workDate < :toDate
        GROUP BY b.bookingStatus
        """)
    List<Object[]> countStatusesByWorkDateRange(@Param("staffId") String staffId,
                                                @Param("fromDate") LocalDate fromDate,
                                                @Param("toDate") LocalDate toDate);
}
