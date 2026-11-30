package com.andysmiledental.api.service.impl.doctor;

import com.andysmiledental.api.constant.NoChargeReason;
import com.andysmiledental.api.dto.request.doctor.CompleteWithoutChargeRequest;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.DoctorSchedule;
import com.andysmiledental.api.entity.IdempotencyRecord;
import com.andysmiledental.api.entity.MedicalRecord;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.repository.BookingRepository;
import com.andysmiledental.api.repository.InvoiceRepository;
import com.andysmiledental.api.repository.MedicalRecordRepository;
import com.andysmiledental.api.repository.RecordEntryRepository;
import com.andysmiledental.api.service.impl.shared.ClinicalCompletionValidator;
import com.andysmiledental.api.service.impl.shared.IdempotencyService;
import com.andysmiledental.api.service.impl.shared.QueueCommandService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DoctorCompletionStateTest {

    @Mock BookingRepository bookingRepository;
    @Mock com.andysmiledental.api.repository.BookingStatusHistoryRepository historyRepository;
    @Mock MedicalRecordRepository medicalRecordRepository;
    @Mock com.andysmiledental.api.service.interfaces.shared.INotificationService notificationService;
    @Mock com.andysmiledental.api.repository.StaffRepository staffRepository;
    @Mock RecordEntryRepository recordEntryRepository;
    @Mock InvoiceRepository invoiceRepository;
    @Mock com.andysmiledental.api.repository.ServiceOrderRepository serviceOrderRepository;
    @Mock QueueCommandService queueCommandService;
    @Mock IdempotencyService idempotencyService;
    @Mock com.andysmiledental.api.repository.QueueEntryRepository queueEntryRepository;
    @Mock ClinicalCompletionValidator validator;
    @Mock com.andysmiledental.api.sse.BookingSsePublisher bookingSsePublisher;
    @InjectMocks DoctorBookingServiceImpl service;

    private Booking booking;

    /** Dựng Booking do đúng bác sĩ phụ trách để kiểm tra state transition. */
    @BeforeEach
    void setUp() {
        booking = Booking.builder().bookingId("booking-1").bookingStatus(3)
                .doctorSchedule(DoctorSchedule.builder()
                        .doctor(Staff.builder().staffId("doctor-1").build()).build())
                .build();
        when(bookingRepository.findByIdWithLock("booking-1")).thenReturn(Optional.of(booking));
        when(idempotencyService.begin(anyString(), anyString(), anyString(), anyString()))
                .thenReturn(new IdempotencyService.IdempotencyDecision(mock(IdempotencyRecord.class), false));
    }

    /** Lý do OTHER phải có ghi chú, trước khi ghi bất cứ trạng thái nào. */
    @Test
    void otherReasonWithoutNoteIsRejected() {
        assertThatThrownBy(() -> service.completeWithoutCharge("booking-1", "doctor-1",
                request(NoChargeReason.OTHER, "  "), "key-1"))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("OTHER");
        verify(bookingRepository, never()).save(any());
        verify(queueCommandService, never()).markCompleted(any(), any());
    }

    /** OTHER có ghi chú được lưu cùng chuyển trạng thái IN_PROGRESS sang DONE. */
    @Test
    void otherReasonWithNoteCompletesBooking() {
        when(medicalRecordRepository.findByBookingId("booking-1"))
                .thenReturn(Optional.of(MedicalRecord.builder().medicalRecordId("record-1").build()));
        when(recordEntryRepository.findByMedicalRecordId("record-1")).thenReturn(List.of());
        when(invoiceRepository.findByBooking_BookingId("booking-1")).thenReturn(List.of());

        var result = service.completeWithoutCharge("booking-1", "doctor-1",
                request(NoChargeReason.OTHER, "  Tư vấn miễn phí  "), "key-2");

        assertThat(result.get("done")).isEqualTo(true);
        assertThat(booking.getBookingStatus()).isEqualTo(4);
        assertThat(booking.getClinicalCompletedAt()).isNotNull();
        assertThat(booking.getNoChargeReason()).isEqualTo(NoChargeReason.OTHER);
        assertThat(booking.getNoChargeNote()).isEqualTo("Tư vấn miễn phí");
        verify(bookingRepository).save(booking);
        verify(queueCommandService).markCompleted(any(), any());
    }

    /** Booking chưa vào IN_PROGRESS không được hoàn tất không thu. */
    @Test
    void checkedInBookingCannotCompleteWithoutCharge() {
        booking.setBookingStatus(2);

        assertThatThrownBy(() -> service.completeWithoutCharge("booking-1", "doctor-1",
                request(NoChargeReason.CONSULTATION_ONLY, null), "key-3"))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("IN_PROGRESS");
        verify(bookingRepository, never()).save(any());
    }

    /** Chuẩn bị yêu cầu hoàn tất ca không thu. */
    private CompleteWithoutChargeRequest request(NoChargeReason reason, String note) {
        CompleteWithoutChargeRequest request = new CompleteWithoutChargeRequest();
        request.setReason(reason);
        request.setNote(note);
        return request;
    }
}
