package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.Patient;
import jakarta.persistence.EntityManager;
import jakarta.persistence.Query;
import lombok.RequiredArgsConstructor;
import org.hibernate.query.NativeQuery;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;

/**
 * Sinh mã booking (AND-yyyyMMdd-NNNN) và mã bệnh nhân (BN-yyyyMMdd-NNNN) an toàn khi nhiều người tạo cùng lúc.
 *
 * Cách làm cũ "đếm số mã cùng tiền tố rồi cộng 1" sai ở hai điểm:
 * 1. Hai giao dịch chạy song song cùng đếm ra một số nên cùng sinh một mã. Khóa dòng khung giờ không chặn được
 *    vì hai người đặt hai khung khác nhau là hai dòng khác nhau.
 * 2. Xóa một bản ghi ở giữa làm số đếm giảm, mã sinh tiếp trùng mã đang có.
 *
 * Cách làm mới: khóa tư vấn (advisory lock) theo tiền tố trong ngày để các lệnh sinh cùng loại mã xếp hàng, rồi lấy
 * số LỚN NHẤT đang có cộng 1. Khóa tự nhả khi giao dịch của nơi gọi commit hoặc rollback, nên nơi gọi phải sinh mã
 * và ghi bản ghi trong cùng một giao dịch. Lệnh chạy sau chờ lệnh trước commit, rồi mới đọc số lớn nhất nên thấy mã mới.
 */
@Component
@RequiredArgsConstructor
public class CodeGenerator {

    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.ofPattern("yyyyMMdd");
    private static final String BOOKING_PREFIX = "AND-";
    private static final String PATIENT_PREFIX = "BN-";
    // Giới hạn 9 chữ số để phép đổi sang integer không tràn
    private static final String SEQUENCE_PATTERN = "[0-9]{1,9}$";

    private final EntityManager entityManager;

    /** Mã booking tiếp theo của hôm nay, ví dụ AND-20261208-0007. */
    @Transactional(propagation = Propagation.REQUIRED)
    public String nextBookingCode() {
        return nextBookingCode(LocalDate.now());
    }

    @Transactional(propagation = Propagation.REQUIRED)
    public String nextBookingCode(LocalDate date) {
        String prefix = BOOKING_PREFIX + date.format(DATE_FORMAT) + "-";
        return prefix + formatSequence(nextSequence(prefix, "booking", "booking_code", Booking.class));
    }

    /** Mã bệnh nhân tiếp theo của hôm nay, ví dụ BN-20261208-0003. */
    @Transactional(propagation = Propagation.REQUIRED)
    public String nextPatientCode() {
        return nextPatientCode(LocalDate.now());
    }

    @Transactional(propagation = Propagation.REQUIRED)
    public String nextPatientCode(LocalDate date) {
        String prefix = PATIENT_PREFIX + date.format(DATE_FORMAT) + "-";
        return prefix + formatSequence(nextSequence(prefix, "patient", "patient_code", Patient.class));
    }

    // Số thứ tự 4 chữ số; quá 9999 thì tự dài ra, vẫn khớp mẫu [0-9]{1,9}
    static String formatSequence(long sequence) {
        return String.format("%04d", sequence);
    }

    private long nextSequence(String prefix, String table, String column, Class<?> entityClass) {
        acquireLock(prefix);
        return findMaxSequence(prefix, table, column, entityClass) + 1;
    }

    /**
     * Khóa xếp hàng theo tiền tố trong ngày, nhả khi giao dịch kết thúc. Tách riêng để JUnit có thể thay thế,
     * vì pg_advisory_xact_lock chỉ có trên PostgreSQL.
     */
    void acquireLock(String key) {
        entityManager
                .createNativeQuery("SELECT CAST(pg_advisory_xact_lock(hashtext(:key)) AS text)")
                .setParameter("key", key)
                .getSingleResult();
    }

    /**
     * Số lớn nhất trong các mã khớp đúng mẫu của tiền tố. Mã khác mẫu (dữ liệu demo cũ như BN-2025-001)
     * bị bỏ qua nên không làm lỗi phép đổi kiểu. Mã cũ 3 chữ số như AND-20261201-012 vẫn được hiểu là 12.
     * Không dùng COUNT vì xóa bản ghi ở giữa làm COUNT giảm và sinh trùng mã đang có.
     */
    long findMaxSequence(String prefix, String table, String column, Class<?> entityClass) {
        String sql = "SELECT COALESCE(MAX(CAST(substring(" + column + " FROM :startPos) AS integer)), 0) "
                + "FROM " + table + " WHERE " + column + " ~ :pattern";
        Query query = entityManager.createNativeQuery(sql)
                .setParameter("startPos", prefix.length() + 1)
                .setParameter("pattern", "^" + prefix + SEQUENCE_PATTERN);
        // Báo cho Hibernate biết truy vấn đọc bảng này để tự đẩy các bản ghi mới chưa flush trong cùng giao dịch
        // xuống trước khi đọc, nếu không hai lần sinh mã liên tiếp trong một giao dịch sẽ ra cùng số
        query.unwrap(NativeQuery.class).addSynchronizedEntityClass(entityClass);
        Object result = query.getSingleResult();
        return ((Number) result).longValue();
    }
}
