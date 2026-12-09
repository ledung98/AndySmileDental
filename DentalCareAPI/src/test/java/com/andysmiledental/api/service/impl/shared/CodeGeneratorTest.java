package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.Patient;
import jakarta.persistence.EntityManager;
import jakarta.persistence.Query;
import org.hibernate.query.NativeQuery;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InOrder;

import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.spy;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * JUnit cho CodeGenerator. pg_advisory_xact_lock chỉ có trên PostgreSQL nên khóa và truy vấn số lớn nhất được thay
 * bằng spy; việc xếp hàng thật giữa các giao dịch song song được kiểm bằng doc/tests/test_booking_code_race.py.
 */
class CodeGeneratorTest {

    private static final LocalDate DAY = LocalDate.of(2026, 12, 8);

    private EntityManager entityManager;
    private CodeGenerator generator;

    @BeforeEach
    void setUp() {
        entityManager = mock(EntityManager.class);
        generator = spy(new CodeGenerator(entityManager));
        doNothing().when(generator).acquireLock(anyString());
    }

    /** Đã xóa booking ở giữa (còn 5 mã nhưng số lớn nhất là 0007): mã mới phải là 0008, không phải 0006. */
    @Test
    void nextBookingCodeUsesMaxSequenceNotCount() {
        doReturn(7L).when(generator).findMaxSequence(eq("AND-20261208-"), eq("booking"), eq("booking_code"), eq(Booking.class));
        assertThat(generator.nextBookingCode(DAY)).isEqualTo("AND-20261208-0008");
    }

    /** Chưa có mã nào trong ngày thì bắt đầu từ 0001. */
    @Test
    void nextBookingCodeStartsAtOneWhenNoCodeToday() {
        doReturn(0L).when(generator).findMaxSequence(anyString(), anyString(), anyString(), any());
        assertThat(generator.nextBookingCode(DAY)).isEqualTo("AND-20261208-0001");
    }

    /** Mã bệnh nhân luôn dạng BN-yyyyMMdd-NNNN, có gạch, 4 chữ số. */
    @Test
    void nextPatientCodeUsesUnifiedFormat() {
        doReturn(2L).when(generator).findMaxSequence(eq("BN-20261208-"), eq("patient"), eq("patient_code"), eq(Patient.class));
        assertThat(generator.nextPatientCode(DAY)).isEqualTo("BN-20261208-0003");
    }

    /** Khóa phải được lấy trước khi đọc số lớn nhất, theo đúng tiền tố trong ngày. */
    @Test
    void lockIsAcquiredBeforeReadingMaxSequence() {
        doReturn(1L).when(generator).findMaxSequence(anyString(), anyString(), anyString(), any());
        generator.nextBookingCode(DAY);
        InOrder order = inOrder(generator);
        order.verify(generator).acquireLock("AND-20261208-");
        order.verify(generator).findMaxSequence(eq("AND-20261208-"), anyString(), anyString(), any());
    }

    /** Số thứ tự 4 chữ số, quá 9999 thì dài ra thay vì cắt. */
    @Test
    void formatSequencePadsToFourDigits() {
        assertThat(CodeGenerator.formatSequence(12)).isEqualTo("0012");
        assertThat(CodeGenerator.formatSequence(12345)).isEqualTo("12345");
    }

    /** Truy vấn chỉ xét mã khớp đúng mẫu của ngày và bỏ qua phần tiền tố khi đổi sang số. */
    @Test
    void findMaxSequenceQueriesOnlyMatchingPrefixAndReturnsNumber() {
        CodeGenerator real = new CodeGenerator(entityManager);
        Query query = mock(Query.class);
        NativeQuery<?> nativeQuery = mock(NativeQuery.class);
        when(entityManager.createNativeQuery(anyString())).thenReturn(query);
        when(query.setParameter(anyString(), any())).thenReturn(query);
        when(query.unwrap(NativeQuery.class)).thenAnswer(invocation -> nativeQuery);
        // Mã cũ 3 chữ số AND-20261201-012 vẫn khớp mẫu [0-9]{1,9} và được hiểu là 12
        when(query.getSingleResult()).thenReturn(12);

        long max = real.findMaxSequence("AND-20261201-", "booking", "booking_code", Booking.class);

        assertThat(max).isEqualTo(12L);
        verify(query).setParameter("startPos", "AND-20261201-".length() + 1);
        verify(query).setParameter("pattern", "^AND-20261201-[0-9]{1,9}$");
        verify(nativeQuery).addSynchronizedEntityClass(Booking.class);
    }
}
