package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.MedicalRecord;
import com.andysmiledental.api.entity.PatientProfile;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

// Truy vấn chỉ đọc cho dashboard bệnh nhân v2: việc cần làm, lời dặn bác sĩ và lịch theo từng hồ sơ.
public interface PatientDashboardInsightRepository extends Repository<Booking, String> {

    // Lịch hôm nay đã đến phòng khám (CHECKED_IN 2) hoặc đang khám (IN_PROGRESS 3) thuộc account.
    @Query("""
        SELECT b FROM Booking b
        JOIN FETCH b.doctorSchedule ds
        JOIN FETCH ds.doctor
        JOIN FETCH ds.service
        LEFT JOIN FETCH ds.room
        JOIN FETCH b.patientProfile pp
        JOIN FETCH pp.patient
        WHERE pp.account.accountId = :accountId AND pp.deleted = false
          AND b.bookingStatus IN (2, 3) AND ds.workDate = :today
        ORDER BY ds.startTime ASC
        """)
    List<Booking> findCurrentVisits(@Param("accountId") String accountId, @Param("today") LocalDate today);

    // Lịch đang chờ thanh toán (WAITING_PAYMENT 7) thuộc account, mới nhất trước.
    @Query("""
        SELECT b FROM Booking b
        JOIN FETCH b.doctorSchedule ds
        JOIN FETCH ds.service
        JOIN FETCH b.patientProfile pp
        JOIN FETCH pp.patient
        WHERE pp.account.accountId = :accountId AND pp.deleted = false AND b.bookingStatus = 7
        ORDER BY ds.workDate DESC, ds.startTime DESC
        """)
    List<Booking> findWaitingPaymentBookings(@Param("accountId") String accountId);

    // Tổng tiền các hoá đơn PENDING (1) theo từng booking, dùng cho dòng nhắc thanh toán.
    @Query("""
        SELECT i.booking.bookingId, SUM(i.finalAmount) FROM Invoice i
        WHERE i.booking.bookingId IN :bookingIds AND i.status = 1
        GROUP BY i.booking.bookingId
        """)
    List<Object[]> sumPendingInvoiceAmounts(@Param("bookingIds") Collection<String> bookingIds);

    // Lịch DONE (4) từ một ngày trở lại đây mà hồ sơ chưa đánh giá bác sĩ.
    @Query("""
        SELECT b FROM Booking b
        JOIN FETCH b.doctorSchedule ds
        JOIN FETCH ds.doctor
        JOIN FETCH ds.service
        JOIN FETCH b.patientProfile pp
        JOIN FETCH pp.patient
        WHERE pp.account.accountId = :accountId AND pp.deleted = false
          AND b.bookingStatus = 4 AND ds.workDate >= :since
          AND NOT EXISTS (SELECT r FROM Rating r WHERE r.booking = b)
        ORDER BY ds.workDate DESC, ds.startTime DESC
        """)
    List<Booking> findUnratedDoneBookings(@Param("accountId") String accountId, @Param("since") LocalDate since);

    // Phiếu khám gần nhất có kết luận, dặn dò hoặc ngày tái khám, của lịch đã xong chuyên môn.
    @Query("""
        SELECT mr FROM MedicalRecord mr
        JOIN FETCH mr.booking b
        JOIN FETCH b.doctorSchedule ds
        JOIN FETCH ds.doctor
        JOIN FETCH ds.service
        JOIN FETCH b.patientProfile pp
        JOIN FETCH pp.patient
        WHERE pp.account.accountId = :accountId AND pp.deleted = false
          AND b.bookingStatus IN (4, 7)
          AND (mr.professionalConclusion IS NOT NULL OR mr.followUpNote IS NOT NULL OR mr.reExaminationDate IS NOT NULL)
        ORDER BY ds.workDate DESC, ds.startTime DESC
        """)
    List<MedicalRecord> findLatestAdviceRecords(@Param("accountId") String accountId, Pageable pageable);

    // Kiểm tra hồ sơ đã có lịch PENDING hoặc BOOKED từ một ngày trở đi, để biết đã đặt lịch tái khám chưa.
    @Query("""
        SELECT COUNT(b) > 0 FROM Booking b JOIN b.doctorSchedule ds
        WHERE b.patientProfile.patientProfileId = :profileId
          AND b.bookingStatus IN (0, 1) AND ds.workDate >= :fromDate
        """)
    boolean existsUpcomingBooking(@Param("profileId") String profileId, @Param("fromDate") LocalDate fromDate);

    // Các hồ sơ chưa xoá của account, hồ sơ bản thân đứng đầu.
    @Query("""
        SELECT pp FROM PatientProfile pp JOIN FETCH pp.patient
        WHERE pp.account.accountId = :accountId AND pp.deleted = false
        ORDER BY pp.self DESC, pp.createdAt ASC
        """)
    List<PatientProfile> findActiveProfiles(@Param("accountId") String accountId);

    // Lịch PENDING hoặc BOOKED sắp tới của mọi hồ sơ trong account, sớm nhất trước.
    @Query("""
        SELECT b FROM Booking b
        JOIN FETCH b.doctorSchedule ds
        JOIN FETCH ds.service
        JOIN FETCH b.patientProfile pp
        WHERE pp.account.accountId = :accountId AND pp.deleted = false
          AND b.bookingStatus IN (0, 1) AND ds.workDate >= :today
        ORDER BY ds.workDate ASC, ds.startTime ASC
        """)
    List<Booking> findUpcomingBookings(@Param("accountId") String accountId, @Param("today") LocalDate today);

    // Ngày khám xong gần nhất của từng hồ sơ trong account.
    @Query("""
        SELECT pp.patientProfileId, MAX(ds.workDate) FROM Booking b
        JOIN b.doctorSchedule ds JOIN b.patientProfile pp
        WHERE pp.account.accountId = :accountId AND pp.deleted = false AND b.bookingStatus = 4
        GROUP BY pp.patientProfileId
        """)
    List<Object[]> findLastVisitDates(@Param("accountId") String accountId);
}
