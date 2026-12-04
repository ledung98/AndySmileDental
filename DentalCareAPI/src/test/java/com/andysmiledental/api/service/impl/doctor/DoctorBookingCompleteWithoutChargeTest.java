package com.andysmiledental.api.service.impl.doctor;

import com.andysmiledental.api.constant.NoChargeReason;
import com.andysmiledental.api.dto.request.doctor.CompleteWithoutChargeRequest;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.DoctorSchedule;
import com.andysmiledental.api.entity.Invoice;
import com.andysmiledental.api.entity.InvoiceItem;
import com.andysmiledental.api.entity.MedicalRecord;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.repository.BookingRepository;
import com.andysmiledental.api.repository.BookingStatusHistoryRepository;
import com.andysmiledental.api.repository.InvoiceRepository;
import com.andysmiledental.api.repository.MedicalRecordRepository;
import com.andysmiledental.api.repository.QueueEntryRepository;
import com.andysmiledental.api.repository.RecordEntryRepository;
import com.andysmiledental.api.repository.ServiceOrderRepository;
import com.andysmiledental.api.repository.StaffRepository;
import com.andysmiledental.api.service.impl.shared.ClinicalCompletionValidator;
import com.andysmiledental.api.service.impl.shared.IdempotencyService;
import com.andysmiledental.api.service.impl.shared.QueueCommandService;
import com.andysmiledental.api.service.interfaces.shared.INotificationService;
import com.andysmiledental.api.sse.BookingSsePublisher;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

// Kiểm các nhánh chính của "Ra về, không thu phí" khi bệnh nhân không làm dịch vụ.
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class DoctorBookingCompleteWithoutChargeTest {

    @Mock BookingRepository bookingRepository;
    @Mock BookingStatusHistoryRepository bookingStatusHistoryRepository;
    @Mock MedicalRecordRepository medicalRecordRepository;
    @Mock INotificationService notificationService;
    @Mock StaffRepository staffRepository;
    @Mock RecordEntryRepository recordEntryRepository;
    @Mock InvoiceRepository invoiceRepository;
    @Mock ServiceOrderRepository serviceOrderRepository;
    @Mock QueueCommandService queueCommandService;
    @Mock IdempotencyService idempotencyService;
    @Mock QueueEntryRepository queueEntryRepository;
    @Mock ClinicalCompletionValidator clinicalCompletionValidator;
    @Mock BookingSsePublisher bookingSsePublisher;

    @InjectMocks
    DoctorBookingServiceImpl service;

    private static final String BOOKING_ID = "booking-001";
    private static final String STAFF_ID = "staff-001";

    private Booking booking;
    private CompleteWithoutChargeRequest request;

    @BeforeEach
    void setUp() {
        Staff doctor = new Staff();
        doctor.setStaffId(STAFF_ID);
        DoctorSchedule schedule = new DoctorSchedule();
        schedule.setDoctor(doctor);

        booking = new Booking();
        booking.setBookingId(BOOKING_ID);
        booking.setDoctorSchedule(schedule);
        booking.setBookingStatus(3);

        MedicalRecord record = new MedicalRecord();
        record.setMedicalRecordId("record-001");

        request = new CompleteWithoutChargeRequest();
        request.setReason(NoChargeReason.PATIENT_DECLINED);

        when(bookingRepository.findByIdWithLock(BOOKING_ID)).thenReturn(Optional.of(booking));
        when(idempotencyService.begin(anyString(), anyString(), anyString(), anyString()))
                .thenReturn(new IdempotencyService.IdempotencyDecision(null, false));
        when(medicalRecordRepository.findByBookingId(BOOKING_ID)).thenReturn(Optional.of(record));
        when(recordEntryRepository.findByMedicalRecordId("record-001")).thenReturn(List.of());
        when(serviceOrderRepository.findByBooking_BookingIdAndStatusIn(eq(BOOKING_ID), anyList()))
                .thenReturn(Optional.empty());
    }

    // Tạo hóa đơn theo trạng thái, có hoặc không có dòng dịch vụ
    private Invoice invoice(int status, boolean withItem) {
        Invoice invoice = new Invoice();
        invoice.setInvoiceId("invoice-" + status);
        invoice.setStatus(status);
        invoice.setItems(new java.util.ArrayList<>());
        if (withItem) {
            InvoiceItem item = new InvoiceItem();
            item.setDescription("Trám răng composite");
            item.setUnitPrice(BigDecimal.valueOf(350000));
            item.setQuantity(1);
            invoice.getItems().add(item);
        }
        return invoice;
    }

    @Test
    @DisplayName("Không có hóa đơn: kết thúc ca, booking sang DONE và không lưu hóa đơn nào")
    void completesWhenNoInvoice() {
        when(invoiceRepository.findByBooking_BookingId(BOOKING_ID)).thenReturn(List.of());

        Map<String, Object> result = service.completeWithoutCharge(BOOKING_ID, STAFF_ID, request, "key-1");

        assertThat(result.get("done")).isEqualTo(true);
        assertThat(booking.getBookingStatus()).isEqualTo(4);
        assertThat(booking.getNoChargeReason()).isEqualTo(NoChargeReason.PATIENT_DECLINED);
        verify(invoiceRepository, never()).save(any());
        verify(bookingSsePublisher).publishArrivalsChanged(BOOKING_ID, 4, STAFF_ID);
    }

    @Test
    @DisplayName("Có hóa đơn nháp rỗng: hủy nháp rồi kết thúc ca")
    void cancelsEmptyDraft() {
        Invoice draft = invoice(0, false);
        when(invoiceRepository.findByBooking_BookingId(BOOKING_ID)).thenReturn(List.of(draft));

        service.completeWithoutCharge(BOOKING_ID, STAFF_ID, request, "key-2");

        assertThat(draft.getStatus()).isEqualTo(3);
        verify(invoiceRepository).save(draft);
        assertThat(booking.getBookingStatus()).isEqualTo(4);
    }

    @Test
    @DisplayName("Nháp đã có dịch vụ: từ chối, booking giữ nguyên trạng thái đang khám")
    void rejectsDraftWithItems() {
        Invoice draft = invoice(0, true);
        when(invoiceRepository.findByBooking_BookingId(BOOKING_ID)).thenReturn(List.of(draft));

        assertThatThrownBy(() -> service.completeWithoutCharge(BOOKING_ID, STAFF_ID, request, "key-3"))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Bỏ các dịch vụ đã chọn");
        assertThat(draft.getStatus()).isEqualTo(0);
        assertThat(booking.getBookingStatus()).isEqualTo(3);
        verify(bookingRepository, never()).save(any());
    }

    @Test
    @DisplayName("Đã có hóa đơn chờ thu: từ chối")
    void rejectsPendingInvoice() {
        when(invoiceRepository.findByBooking_BookingId(BOOKING_ID)).thenReturn(List.of(invoice(1, true)));

        assertThatThrownBy(() -> service.completeWithoutCharge(BOOKING_ID, STAFF_ID, request, "key-4"))
                .isInstanceOf(BadRequestException.class);
        assertThat(booking.getBookingStatus()).isEqualTo(3);
    }

    @Test
    @DisplayName("Bác sĩ không phụ trách ca: từ chối")
    void rejectsOtherDoctor() {
        assertThatThrownBy(() -> service.completeWithoutCharge(BOOKING_ID, "staff-khac", request, "key-5"))
                .isInstanceOf(AccessDeniedException.class);
        assertThat(booking.getBookingStatus()).isEqualTo(3);
    }
}
