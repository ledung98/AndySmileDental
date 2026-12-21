// FILE LƯU TẠM (file 12, J7). Đích: DentalCareAPI/src/test/java/com/andysmiledental/api/service/impl/doctor/DoctorBookingCompleteVisitTest.java
// Phạm vi: completeVisit, các nhánh từ chối trước bước kiểm biên bản (ClinicalCompletionValidator).
// Nhánh thành công không đưa vào đây vì cần validator thật; sẽ bổ sung khi có kiểm tra tiếp theo.
// Chưa biên dịch, chưa chạy.
package com.andysmiledental.api.service.impl.doctor;

import com.andysmiledental.api.constant.InvoiceCollectionFlow;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.DoctorSchedule;
import com.andysmiledental.api.entity.Invoice;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.*;
import com.andysmiledental.api.service.impl.shared.IdempotencyService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class DoctorBookingCompleteVisitTest {

    @Mock BookingRepository bookingRepository;
    @Mock BookingStatusHistoryRepository bookingStatusHistoryRepository;
    @Mock MedicalRecordRepository medicalRecordRepository;
    @Mock RecordEntryRepository recordEntryRepository;
    @Mock InvoiceRepository invoiceRepository;
    @Mock ServiceOrderRepository serviceOrderRepository;
    @Mock IdempotencyService idempotencyService;
    @Mock QueueEntryRepository queueEntryRepository;

    @InjectMocks
    DoctorBookingServiceImpl service;

    private static final String BOOKING = "booking-001";
    private static final String DOCTOR = "staff-001";

    private IdempotencyService.IdempotencyDecision freshDecision() {
        IdempotencyService.IdempotencyDecision d = mock(IdempotencyService.IdempotencyDecision.class);
        when(d.replay()).thenReturn(false);
        when(idempotencyService.begin(any(), any(), any(), any())).thenReturn(d);
        return d;
    }

    private Booking booking(String ownerStaffId, int status, LocalDateTime clinicalCompletedAt) {
        Staff staff = mock(Staff.class);
        when(staff.getStaffId()).thenReturn(ownerStaffId);
        DoctorSchedule schedule = mock(DoctorSchedule.class);
        when(schedule.getDoctor()).thenReturn(staff);
        Booking b = mock(Booking.class);
        when(b.getDoctorSchedule()).thenReturn(schedule);
        when(b.getBookingStatus()).thenReturn(status);
        when(b.getClinicalCompletedAt()).thenReturn(clinicalCompletedAt);
        return b;
    }

    private Invoice invoice(InvoiceCollectionFlow flow, int status) {
        Invoice inv = mock(Invoice.class);
        when(inv.getCollectionFlow()).thenReturn(flow);
        when(inv.getStatus()).thenReturn(status);
        return inv;
    }

    @Test
    void completeVisit_bookingMissing_notFound() {
        when(bookingRepository.findByIdWithLock(BOOKING)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.completeVisit(BOOKING, DOCTOR, null))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void completeVisit_notOwnerDoctor_denied() {
        when(bookingRepository.findByIdWithLock(BOOKING)).thenAnswer(inv -> Optional.of(booking("staff-999", 3, null)));

        assertThatThrownBy(() -> service.completeVisit(BOOKING, DOCTOR, null))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void completeVisit_noActiveInvoice_conflict() {
        freshDecision();
        when(bookingRepository.findByIdWithLock(BOOKING)).thenAnswer(inv -> Optional.of(booking(DOCTOR, 3, null)));
        when(invoiceRepository.findMainByBookingIdWithLock(BOOKING)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.completeVisit(BOOKING, DOCTOR, null))
                .isInstanceOf(ConflictException.class);
    }

    @Test
    void completeVisit_alreadyClinicallyCompleted_conflict() {
        freshDecision();
        when(bookingRepository.findByIdWithLock(BOOKING))
                .thenAnswer(inv -> Optional.of(booking(DOCTOR, 7, LocalDateTime.now().minusHours(1))));
        when(invoiceRepository.findMainByBookingIdWithLock(BOOKING))
                .thenAnswer(inv -> Optional.of(invoice(InvoiceCollectionFlow.POST_EXAM, 1)));

        assertThatThrownBy(() -> service.completeVisit(BOOKING, DOCTOR, null))
                .isInstanceOf(ConflictException.class);
    }

    @Test
    void completeVisit_postExamInvoiceNotPaid_conflict() {
        freshDecision();
        when(bookingRepository.findByIdWithLock(BOOKING)).thenAnswer(inv -> Optional.of(booking(DOCTOR, 3, null)));
        when(invoiceRepository.findMainByBookingIdWithLock(BOOKING))
                .thenAnswer(inv -> Optional.of(invoice(InvoiceCollectionFlow.POST_EXAM, 0)));

        assertThatThrownBy(() -> service.completeVisit(BOOKING, DOCTOR, null))
                .isInstanceOf(ConflictException.class);
    }

    @Test
    void completeVisit_preProcedureNotConfirmedByCounter_conflict() {
        freshDecision();
        when(bookingRepository.findByIdWithLock(BOOKING)).thenAnswer(inv -> Optional.of(booking(DOCTOR, 3, null)));
        when(invoiceRepository.findMainByBookingIdWithLock(BOOKING))
                .thenAnswer(inv -> Optional.of(invoice(InvoiceCollectionFlow.PRE_PROCEDURE, 1)));

        assertThatThrownBy(() -> service.completeVisit(BOOKING, DOCTOR, null))
                .isInstanceOf(ConflictException.class);
    }

    @Test
    void completeVisit_collectionFlowNotChosen_conflict() {
        freshDecision();
        when(bookingRepository.findByIdWithLock(BOOKING)).thenAnswer(inv -> Optional.of(booking(DOCTOR, 3, null)));
        when(invoiceRepository.findMainByBookingIdWithLock(BOOKING))
                .thenAnswer(inv -> Optional.of(invoice(null, 1)));

        assertThatThrownBy(() -> service.completeVisit(BOOKING, DOCTOR, null))
                .isInstanceOf(ConflictException.class);
    }

    @Test
    void completeVisit_noMedicalRecord_badRequest() {
        freshDecision();
        when(bookingRepository.findByIdWithLock(BOOKING)).thenAnswer(inv -> Optional.of(booking(DOCTOR, 3, null)));
        when(invoiceRepository.findMainByBookingIdWithLock(BOOKING))
                .thenAnswer(inv -> Optional.of(invoice(InvoiceCollectionFlow.POST_EXAM, 1)));
        when(medicalRecordRepository.findByBookingId(BOOKING)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.completeVisit(BOOKING, DOCTOR, null))
                .isInstanceOf(BadRequestException.class);
    }
}
