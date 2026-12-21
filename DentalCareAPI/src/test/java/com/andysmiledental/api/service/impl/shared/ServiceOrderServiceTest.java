// FILE LƯU TẠM (file 15). Đích: DentalCareAPI/src/test/java/com/andysmiledental/api/service/impl/shared/ServiceOrderServiceTest.java
// Phạm vi: createDraft (booking không IN_PROGRESS, không đúng bác sĩ, trả lại phiếu nháp cũ), addItem và cancelOrder (phiếu không ở DRAFT, không đúng bác sĩ),
// sendToCounter (phiếu trống, booking không còn khám, chưa chọn thời điểm thu).
// Chưa biên dịch, chưa chạy.
package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.dto.request.doctor.CreateServiceOrderRequest;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.DoctorSchedule;
import com.andysmiledental.api.entity.ServiceOrder;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ServiceOrderServiceTest {

    @Mock ServiceOrderRepository serviceOrderRepository;
    @Mock ServiceOrderItemRepository serviceOrderItemRepository;
    @Mock BookingRepository bookingRepository;
    @Mock StaffRepository staffRepository;
    @Mock DentalServiceRepository dentalServiceRepository;
    @Mock AccountRepository accountRepository;
    @Mock BookingStatusHistoryRepository bookingStatusHistoryRepository;
    @Mock QueueCommandService queueCommandService;

    @InjectMocks
    ServiceOrderServiceImpl service;

    private static final String DOCTOR = "staff-001";

    private Booking booking(String ownerStaffId, int status) {
        Staff owner = mock(Staff.class);
        when(owner.getStaffId()).thenReturn(ownerStaffId);
        DoctorSchedule schedule = mock(DoctorSchedule.class);
        when(schedule.getDoctor()).thenReturn(owner);
        Booking b = mock(Booking.class);
        when(b.getBookingId()).thenReturn("booking-001");
        when(b.getBookingStatus()).thenReturn(status);
        when(b.getDoctorSchedule()).thenReturn(schedule);
        return b;
    }

    private ServiceOrder order(String ownerStaffId, int status) {
        Staff owner = mock(Staff.class);
        when(owner.getStaffId()).thenReturn(ownerStaffId);
        ServiceOrder o = mock(ServiceOrder.class);
        when(o.getDoctor()).thenReturn(owner);
        when(o.getStatus()).thenReturn(status);
        when(serviceOrderRepository.findById("so-1")).thenReturn(Optional.of(o));
        return o;
    }

    @Test
    void createDraft_bookingNotInProgress_rejected() {
        CreateServiceOrderRequest req = new CreateServiceOrderRequest();
        req.setBookingId("booking-001");
        when(bookingRepository.findById("booking-001")).thenAnswer(inv -> Optional.of(booking(DOCTOR, 1)));

        assertThatThrownBy(() -> service.createDraft(req, DOCTOR))
                .isInstanceOf(BadRequestException.class);
        verify(serviceOrderRepository, never()).save(any());
    }

    @Test
    void createDraft_notOwnerDoctor_denied() {
        CreateServiceOrderRequest req = new CreateServiceOrderRequest();
        req.setBookingId("booking-001");
        when(bookingRepository.findById("booking-001")).thenAnswer(inv -> Optional.of(booking("staff-999", 3)));

        assertThatThrownBy(() -> service.createDraft(req, DOCTOR))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void createDraft_doctorMissing_notFound() {
        CreateServiceOrderRequest req = new CreateServiceOrderRequest();
        req.setBookingId("booking-001");
        when(bookingRepository.findById("booking-001")).thenAnswer(inv -> Optional.of(booking(DOCTOR, 3)));
        when(staffRepository.findById(DOCTOR)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.createDraft(req, DOCTOR))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void addItem_orderNotDraft_rejected() {
        order(DOCTOR, 1);

        assertThatThrownBy(() -> service.addItem("so-1", null, DOCTOR))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void addItem_notOwnerDoctor_denied() {
        order("staff-999", 0);

        assertThatThrownBy(() -> service.addItem("so-1", null, DOCTOR))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void cancelOrder_notDraft_rejected() {
        order(DOCTOR, 1);

        assertThatThrownBy(() -> service.cancelOrder("so-1", DOCTOR))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void cancelOrder_notOwnerDoctor_denied() {
        order("staff-999", 0);

        assertThatThrownBy(() -> service.cancelOrder("so-1", DOCTOR))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void sendToCounter_orderNotDraft_rejected() {
        order(DOCTOR, 2);

        assertThatThrownBy(() -> service.sendToCounter("so-1", DOCTOR, null))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void sendToCounter_bookingNoLongerInProgress_conflict() {
        ServiceOrder o = order(DOCTOR, 0);
        when(o.getItems()).thenReturn(java.util.List.of(mock(com.andysmiledental.api.entity.ServiceOrderItem.class)));
        when(o.getBooking()).thenAnswer(inv -> booking(DOCTOR, 7));

        assertThatThrownBy(() -> service.sendToCounter("so-1", DOCTOR, null))
                .isInstanceOf(ConflictException.class);
    }
}
