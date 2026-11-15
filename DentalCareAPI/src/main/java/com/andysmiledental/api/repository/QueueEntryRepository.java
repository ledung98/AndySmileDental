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

    /** Lấy và khóa QueueEntry còn hoạt động của Booking để bảo vệ state transition. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT qe FROM QueueEntry qe WHERE qe.booking.bookingId = :bookingId AND qe.status IN :statuses")
    Optional<QueueEntry> findActiveByBookingIdWithLock(
            @Param("bookingId") String bookingId,
            @Param("statuses") List<QueueEntryStatus> statuses
    );

    /** Lấy hàng chờ của bác sĩ trong ngày theo thứ tự phục vụ cơ bản. */
    @Query("""
            SELECT qe FROM QueueEntry qe
            WHERE qe.doctor.staffId = :doctorStaffId
              AND qe.queueDate = :queueDate
              AND qe.status = com.andysmiledental.api.constant.QueueEntryStatus.WAITING
              AND qe.booking.bookingStatus = 2
            ORDER BY qe.priority DESC,
                     qe.booking.doctorSchedule.startTime ASC,
                     qe.late ASC,
                     qe.walkIn ASC,
                     qe.enteredAt ASC,
                     qe.queueNumber ASC
            """)
    List<QueueEntry> findWaitingQueue(
            @Param("doctorStaffId") String doctorStaffId,
            @Param("queueDate") LocalDate queueDate
    );
}
