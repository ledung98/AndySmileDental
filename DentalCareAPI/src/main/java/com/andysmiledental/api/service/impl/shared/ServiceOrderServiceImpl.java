package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.constant.InvoiceCollectionFlow;
import com.andysmiledental.api.dto.request.doctor.AddServiceOrderItemRequest;
import com.andysmiledental.api.dto.request.doctor.CreateServiceOrderRequest;
import com.andysmiledental.api.dto.response.doctor.ServiceOrderItemResponse;
import com.andysmiledental.api.dto.response.doctor.ServiceOrderResponse;
import com.andysmiledental.api.entity.*;
import com.andysmiledental.api.exception.*;
import com.andysmiledental.api.repository.*;
import com.andysmiledental.api.service.interfaces.shared.IServiceOrderService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ServiceOrderServiceImpl implements IServiceOrderService {

    private final ServiceOrderRepository serviceOrderRepository;
    private final ServiceOrderItemRepository serviceOrderItemRepository;
    private final BookingRepository bookingRepository;
    private final StaffRepository staffRepository;
    private final DentalServiceRepository dentalServiceRepository;
    private final AccountRepository accountRepository;
    private final BookingStatusHistoryRepository bookingStatusHistoryRepository;
    private final QueueCommandService queueCommandService;

    // Bác sĩ tạo phiếu chỉ định DRAFT cho booking đang IN_PROGRESS
    // Nếu đã có phiếu DRAFT thì trả về phiếu hiện tại, không tạo thêm
    @Override
    @Transactional
    public ServiceOrderResponse createDraft(CreateServiceOrderRequest request, String doctorStaffId) {
        Booking booking = bookingRepository.findById(request.getBookingId())
            .orElseThrow(() -> new NotFoundException("Không tìm thấy booking: " + request.getBookingId()));

        // Chỉ cho phép tạo phiếu khi booking đang IN_PROGRESS (3)
        if (booking.getBookingStatus() != 3) {
            throw new BadRequestException("Chỉ có thể tạo phiếu chỉ định khi booking đang IN_PROGRESS");
        }

        // Kiểm tra bác sĩ có phải người phụ trách booking này không
        validateDoctorOwnership(booking, doctorStaffId);

        Staff doctor = staffRepository.findById(doctorStaffId)
            .orElseThrow(() -> new NotFoundException("Không tìm thấy bác sĩ"));

        // Nếu đã có phiếu DRAFT (0) thì trả về phiếu cũ, không tạo mới
        var existingDraft = serviceOrderRepository
            .findByBooking_BookingIdAndStatusIn(booking.getBookingId(), List.of(0));
        if (existingDraft.isPresent()) {
            return toResponse(existingDraft.get());
        }

        ServiceOrder order = ServiceOrder.builder()
            .booking(booking)
            .doctor(doctor)
            .status(0)
            .note(request.getNote())
            .build();

        serviceOrderRepository.save(order);
        return toResponse(order);
    }

    // Bác sĩ thêm dịch vụ vào phiếu chỉ định DRAFT
    @Override
    @Transactional
    public ServiceOrderResponse addItem(String serviceOrderId, AddServiceOrderItemRequest request, String doctorStaffId) {
        ServiceOrder order = findOrderOrThrow(serviceOrderId);
        validateDoctorOwnsOrder(order, doctorStaffId);

        if (order.getStatus() != 0) {
            throw new BadRequestException("Chỉ có thể thêm dịch vụ khi phiếu còn ở trạng thái DRAFT");
        }

        DentalService dentalService = null;
        if (request.getServiceId() != null) {
            dentalService = dentalServiceRepository.findById(request.getServiceId())
                .orElseThrow(() -> new NotFoundException("Không tìm thấy dịch vụ id=" + request.getServiceId()));
        }

        BigDecimal subtotal = request.getEstimatedPrice()
            .multiply(BigDecimal.valueOf(request.getQuantity()));

        ServiceOrderItem item = ServiceOrderItem.builder()
            .serviceOrder(order)
            .service(dentalService)
            .description(request.getDescription())
            .estimatedPrice(request.getEstimatedPrice())
            .quantity(request.getQuantity())
            .subtotal(subtotal)
            .build();

        order.getItems().add(item);
        serviceOrderRepository.save(order);
        return toResponse(order);
    }

    // Bác sĩ xóa một dịch vụ khỏi phiếu chỉ định DRAFT
    @Override
    @Transactional
    public ServiceOrderResponse removeItem(String serviceOrderId, String itemId, String doctorStaffId) {
        ServiceOrder order = findOrderOrThrow(serviceOrderId);
        validateDoctorOwnsOrder(order, doctorStaffId);

        if (order.getStatus() != 0) {
            throw new BadRequestException("Chỉ có thể xóa dịch vụ khi phiếu còn ở trạng thái DRAFT");
        }

        boolean removed = order.getItems().removeIf(i -> i.getServiceOrderItemId().equals(itemId));
        if (!removed) {
            throw new NotFoundException("Không tìm thấy dịch vụ trong phiếu chỉ định");
        }

        serviceOrderRepository.save(order);
        return toResponse(order);
    }

    // Bác sĩ gửi phiếu chỉ định để tham khảo, không tự thay đổi trạng thái Booking.
    @Override
    @Transactional
    public ServiceOrderResponse sendToCounter(String serviceOrderId, String doctorStaffId,
                                              InvoiceCollectionFlow collectionFlow) {
        ServiceOrder order = findOrderOrThrow(serviceOrderId);
        validateDoctorOwnsOrder(order, doctorStaffId);

        if (order.getStatus() != 0) {
            throw new BadRequestException("Chỉ có thể gửi phiếu khi đang ở trạng thái DRAFT");
        }

        if (order.getItems().isEmpty()) {
            throw new BadRequestException("Phiếu chỉ định không được để trống. Vui lòng thêm ít nhất một dịch vụ");
        }

        if (order.getBooking().getBookingStatus() != 3) {
            throw new ConflictException("Booking không còn ở trạng thái đang khám");
        }
        if (collectionFlow == null || collectionFlow == InvoiceCollectionFlow.SCHEDULE_ONLY) {
            throw new BadRequestException("Bác sĩ phải chọn thời điểm thu tiền cho ca khám");
        }

        order.setCollectionFlow(collectionFlow);
        order.setStatus(1);
        serviceOrderRepository.save(order);
        return toResponse(order);
    }

    // Bác sĩ chỉ hủy phiếu khi còn DRAFT vì gửi sang quầy đã kết thúc phần khám.
    @Override
    @Transactional
    public ServiceOrderResponse cancelOrder(String serviceOrderId, String doctorStaffId) {
        ServiceOrder order = findOrderOrThrow(serviceOrderId);
        validateDoctorOwnsOrder(order, doctorStaffId);

        if (order.getStatus() != 0) {
            throw new BadRequestException("Chỉ có thể hủy phiếu khi đang ở trạng thái DRAFT");
        }

        order.setStatus(3);
        serviceOrderRepository.save(order);
        return toResponse(order);
    }

    // Bác sĩ xem phiếu chỉ định hiện tại của một booking
    @Override
    public ServiceOrderResponse getByBookingId(String bookingId, String doctorStaffId) {
        ServiceOrder order = serviceOrderRepository
            .findByBooking_BookingIdAndStatusIn(bookingId, List.of(0, 1))
            .orElseThrow(() -> new NotFoundException("Không có phiếu chỉ định đang hoạt động cho booking này"));

        validateDoctorOwnsOrder(order, doctorStaffId);
        return toResponse(order);
    }

    // Thu ngân xem danh sách phiếu chỉ định đang SENT — phục vụ màn quầy thu ngân
    @Override
    public Page<ServiceOrderResponse> getSentOrders(String keyword, Pageable pageable) {
        String kw = (keyword != null && keyword.isBlank()) ? null : keyword;
        return serviceOrderRepository.findSentOrders(kw, pageable).map(this::toResponse);
    }

    // Kiểm tra bác sĩ có phải người phụ trách booking không
    private void validateDoctorOwnership(Booking booking, String doctorStaffId) {
        if (booking.getDoctorSchedule() == null ||
            !booking.getDoctorSchedule().getDoctor().getStaffId().equals(doctorStaffId)) {
            throw new AccessDeniedException("Bác sĩ không có quyền thao tác với booking này");
        }
    }

    // Kiểm tra bác sĩ có phải người tạo phiếu chỉ định không
    private void validateDoctorOwnsOrder(ServiceOrder order, String doctorStaffId) {
        if (!order.getDoctor().getStaffId().equals(doctorStaffId)) {
            throw new AccessDeniedException("Bác sĩ không có quyền thao tác với phiếu chỉ định này");
        }
    }

    private ServiceOrder findOrderOrThrow(String serviceOrderId) {
        return serviceOrderRepository.findById(serviceOrderId)
            .orElseThrow(() -> new NotFoundException("Không tìm thấy phiếu chỉ định: " + serviceOrderId));
    }

    // Tính tổng tạm tính từ tất cả item trong phiếu
    private BigDecimal calcEstimatedTotal(ServiceOrder order) {
        return order.getItems().stream()
            .map(ServiceOrderItem::getSubtotal)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    // Mapping entity sang DTO response
    private ServiceOrderResponse toResponse(ServiceOrder order) {
        PatientProfile pp = order.getBooking().getPatientProfile();
        // PatientProfile không có fullName/phoneNumber trực tiếp — lấy từ Patient liên kết
        String patientName = (pp.getPatient() != null) ? pp.getPatient().getFullName() : "";
        String patientPhone = (pp.getPatient() != null) ? pp.getPatient().getPhoneNumber() : "";

        List<ServiceOrderItemResponse> itemResponses = order.getItems().stream()
            .map(item -> ServiceOrderItemResponse.builder()
                .serviceOrderItemId(item.getServiceOrderItemId())
                .serviceId(item.getService() != null ? item.getService().getServiceId() : null)
                .serviceName(item.getService() != null ? item.getService().getServiceName() : null)
                .description(item.getDescription())
                .estimatedPrice(item.getEstimatedPrice())
                .quantity(item.getQuantity())
                .subtotal(item.getSubtotal())
                .build())
            .collect(Collectors.toList());

        return ServiceOrderResponse.builder()
            .serviceOrderId(order.getServiceOrderId())
            .bookingId(order.getBooking().getBookingId())
            .bookingCode(order.getBooking().getBookingCode())
            .patientName(patientName)
            .patientPhone(patientPhone)
            .doctorName(order.getDoctor().getFullName())
            .status(order.getStatus())
            .collectionFlow(order.getCollectionFlow())
            .note(order.getNote())
            .estimatedTotal(calcEstimatedTotal(order))
            .createdAt(order.getCreatedAt())
            .updatedAt(order.getUpdatedAt())
            .items(itemResponses)
            .build();
    }
}
