package com.andysmiledental.api.repository;

import com.andysmiledental.api.constant.QueueEntryStatus;
import com.andysmiledental.api.entity.QueueEntry;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface QueueEntryRepository extends JpaRepository<QueueEntry, String> {

    /** Lấy và khóa QueueEntry theo ID để cập nhật điều phối an toàn. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT qe FROM QueueEntry qe WHERE qe.queueEntryId = :queueEntryId")
    Optional<QueueEntry> findByIdWithLock(@Param("queueEntryId") String queueEntryId);

    /** Lấy và khóa QueueEntry còn hoạt động của Booking để bảo vệ state transition. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT qe FROM QueueEntry qe WHERE qe.booking.bookingId = :bookingId AND qe.status IN :statuses")
    Optional<QueueEntry> findActiveByBookingIdWithLock(
            @Param("bookingId") String bookingId,
            @Param("statuses") List<QueueEntryStatus> statuses
    );

    /** Lấy QueueEntry còn hoạt động để hiển thị số thứ tự trong danh sách công việc. */
    @Query("SELECT qe FROM QueueEntry qe WHERE qe.booking.bookingId = :bookingId AND qe.status IN :statuses")
    Optional<QueueEntry> findActiveByBookingId(
            @Param("bookingId") String bookingId,
            @Param("statuses") List<QueueEntryStatus> statuses
    );

    /** Khóa lượt ở quầy hoặc lượt cũ của Booking để đưa ca trả trước về bác sĩ. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<QueueEntry> findFirstByBooking_BookingIdAndStatusInOrderByEnteredAtDesc(
            String bookingId, List<QueueEntryStatus> statuses);

    /** Lấy QueueEntry đang chờ của một bác sĩ trong ngày để Service tính thứ tự phục vụ. */
    @Query("""
            SELECT qe FROM QueueEntry qe
            JOIN FETCH qe.booking b
            JOIN FETCH b.doctorSchedule ds
            JOIN FETCH b.patientProfile pp
            JOIN FETCH pp.patient p
            JOIN FETCH qe.doctor d
            WHERE qe.doctor.staffId = :doctorStaffId
              AND qe.queueDate = :queueDate
              AND qe.status = :queueStatus
              AND b.bookingStatus = :bookingStatus
            """)
    List<QueueEntry> findWaitingQueue(
            @Param("doctorStaffId") String doctorStaffId,
            @Param("queueDate") LocalDate queueDate,
            @Param("queueStatus") QueueEntryStatus queueStatus,
            @Param("bookingStatus") Integer bookingStatus
    );

    /** Lấy QueueEntry đang chờ của mọi bác sĩ trong ngày cho màn hình lễ tân. */
    @Query("""
            SELECT qe FROM QueueEntry qe
            JOIN FETCH qe.booking b
            JOIN FETCH b.doctorSchedule ds
            JOIN FETCH b.patientProfile pp
            JOIN FETCH pp.patient p
            JOIN FETCH qe.doctor d
            WHERE qe.queueDate = :queueDate
              AND qe.status = :queueStatus
              AND b.bookingStatus = :bookingStatus
            """)
    List<QueueEntry> findWaitingQueueByDate(
            @Param("queueDate") LocalDate queueDate,
            @Param("queueStatus") QueueEntryStatus queueStatus,
            @Param("bookingStatus") Integer bookingStatus
    );
}
