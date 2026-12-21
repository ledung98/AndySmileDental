package com.andysmiledental.api.service.impl.shared;

import jakarta.persistence.EntityManager;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.DoctorSchedule;
import com.andysmiledental.api.entity.Invoice;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.repository.InvoiceRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

/**
 * Kiểm tra xuất PDF hóa đơn (US-24 AC2).
 * Hóa đơn còn Nháp (DRAFT = 0) thì xuất PDF bị từ chối.
 */
@ExtendWith(MockitoExtension.class)
class InvoicePdfRulesTest {

    @Mock InvoiceRepository invoiceRepository;
    // Service đọc lại hóa đơn sau khi khóa (DEF-02)
    @Mock EntityManager entityManager;

    @InjectMocks InvoiceServiceImpl service;

    @Test
    void draftInvoiceCannotBeExportedAsPdf() {
        Staff doctor = Staff.builder().staffId("doctor-1").build();
        DoctorSchedule schedule = DoctorSchedule.builder().doctor(doctor).build();
        Booking booking = Booking.builder().bookingId("bk-1").doctorSchedule(schedule).build();
        Invoice draft = Invoice.builder().invoiceId("inv-1").booking(booking).status(0).build();
        when(invoiceRepository.findById("inv-1")).thenReturn(Optional.of(draft));

        assertThatThrownBy(() -> service.exportInvoicePdf("inv-1", "doctor-1"))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("PENDING");
    }
}
