package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.constant.PaymentMethod;
import com.andysmiledental.api.constant.PaymentTransactionStatus;
import com.andysmiledental.api.constant.InvoiceCollectionFlow;
import com.andysmiledental.api.dto.request.invoice.AddInvoiceItemRequest;
import com.andysmiledental.api.dto.request.invoice.CreateDraftInvoiceRequest;
import com.andysmiledental.api.dto.request.invoice.CreateInvoiceFromServiceOrderRequest;
import com.andysmiledental.api.dto.response.invoice.InvoiceItemResponse;
import com.andysmiledental.api.dto.response.invoice.InvoiceResponse;
import com.andysmiledental.api.entity.ServiceOrder;
import com.andysmiledental.api.entity.ServiceOrderItem;
import com.andysmiledental.api.repository.ServiceOrderRepository;
import com.andysmiledental.api.entity.*;
import com.andysmiledental.api.exception.*;
import com.andysmiledental.api.repository.*;
import com.andysmiledental.api.service.interfaces.shared.IInvoiceService;
import com.andysmiledental.api.service.interfaces.shared.INotificationService;
import com.andysmiledental.api.payment.service.PaymentCompletionService;
import com.andysmiledental.api.sse.BookingSsePublisher;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.lowagie.text.*;
import com.lowagie.text.Font;
import com.lowagie.text.pdf.*;
import com.andysmiledental.api.repository.MedicalRecordRepository;
import com.andysmiledental.api.repository.RecordEntryRepository;
import org.springframework.core.io.ClassPathResource;
import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.time.format.DateTimeFormatter;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class InvoiceServiceImpl implements IInvoiceService {

    private final InvoiceRepository invoiceRepository;
    private final InvoiceItemRepository invoiceItemRepository;
    private final BookingRepository bookingRepository;
    private final DentalServiceRepository dentalServiceRepository;
    private final AccountRepository accountRepository;
    private final INotificationService notificationService;
    private final MedicalRecordRepository medicalRecordRepository;
    private final RecordEntryRepository recordEntryRepository;
    private final PaymentScheduleRepository paymentScheduleRepository;
    private final PaymentTransactionRepository paymentTransactionRepository;
    private final TreatmentSessionRepository treatmentSessionRepository;
    private final TreatmentPlanRepository treatmentPlanRepository;
    private final ServiceOrderRepository serviceOrderRepository;
    private final PaymentCompletionService paymentCompletionService;
    private final BookingStatusHistoryRepository bookingStatusHistoryRepository;
    private final QueueCommandService queueCommandService;
    private final IdempotencyService idempotencyService;
    private final BookingSsePublisher bookingSsePublisher;
    private final EntityManager entityManager;

    // ── Lấy invoice duy nhất của booking, kiểm tra quyền truy cập theo role
    @Override
    public InvoiceResponse getInvoiceByBookingId(String bookingId, String requesterId, boolean isDoctor) {
        Booking booking = findBookingOrThrow(bookingId);

        if (isDoctor) {
            // Bác sĩ chỉ được xem invoice thuộc lịch của mình
            validateDoctorOwnership(booking, requesterId);
        } else {
            // Bệnh nhân chỉ được xem invoice của booking thuộc account đang đăng nhập
            String profileAccountId = booking.getPatientProfile().getAccount() != null
                    ? booking.getPatientProfile().getAccount().getAccountId() : null;
            if (!requesterId.equals(profileAccountId)) {
                throw new AccessDeniedException("Bạn không có quyền xem hóa đơn này");
            }
        }

        Invoice invoice = invoiceRepository
                .findActiveByBookingId(bookingId)
                .orElse(null);
        return invoice != null ? toResponse(invoice) : null;
    }

    // ── Admin (thu ngân) xem invoice của bất kỳ booking nào, không kiểm tra ownership
    @Override
    public InvoiceResponse getInvoiceByBookingIdForAdmin(String bookingId) {
        findBookingOrThrow(bookingId);
        Invoice invoice = invoiceRepository
                .findActiveByBookingId(bookingId)
                .orElse(null);
        return invoice != null ? toResponse(invoice) : null;
    }

    // ── Bác sĩ tạo invoice DRAFT, nếu đã có thì trả về invoice cũ
    // request có thể null (invoice thường) hoặc kèm paymentScheduleId/treatmentSessionId
    // nếu booking này là FOLLOW_UP phục vụ thu 1 đợt cụ thể của TreatmentPlan
    @Override
    @Transactional
    public InvoiceResponse createDraft(String bookingId, String staffId, CreateDraftInvoiceRequest request) {
        Booking booking = bookingRepository.findByIdWithLock(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking: " + bookingId));

        // Kiểm tra booking đang IN_PROGRESS (status=3)
        if (booking.getBookingStatus() != 3
                && !(booking.getBookingStatus() == 7 && booking.getClinicalCompletedAt() != null)) {
            throw new BadRequestException("Chỉ được tạo hóa đơn khi đang khám hoặc cần lập lại khoản thu sau khám");
        }
        // Kiểm tra bác sĩ có quyền
        validateDoctorOwnership(booking, staffId);

        // Resolve PaymentSchedule/TreatmentSession liên kết nếu có yêu cầu, không cho truyền cả 2 cùng lúc
        PaymentSchedule linkedSchedule = null;
        TreatmentSession linkedSession = null;
        if (request != null) {
            boolean hasScheduleId = request.getPaymentScheduleId() != null && !request.getPaymentScheduleId().isBlank();
            boolean hasSessionId = request.getTreatmentSessionId() != null && !request.getTreatmentSessionId().isBlank();
            if (hasScheduleId && hasSessionId) {
                throw new BadRequestException("Chỉ được liên kết với 1 trong 2: PaymentSchedule hoặc TreatmentSession, không được cả hai");
            }
            if (hasScheduleId) {
                linkedSchedule = paymentScheduleRepository.findById(request.getPaymentScheduleId())
                        .orElseThrow(() -> new NotFoundException("Không tìm thấy kỳ thanh toán (PaymentSchedule)"));
                // Chỉ được thu kỳ đang PENDING hoặc OVERDUE, không thu lại kỳ đã PAID
                if (linkedSchedule.getStatus() == 1) {
                    throw new BadRequestException("Kỳ thanh toán này đã được thu rồi");
                }
                if (!linkedSchedule.getTreatmentPlan().getPatientProfile().getPatientProfileId()
                        .equals(booking.getPatientProfile().getPatientProfileId())) {
                    throw new AccessDeniedException("Kỳ thanh toán không thuộc bệnh nhân của ca khám");
                }
            }
            if (hasSessionId) {
                linkedSession = treatmentSessionRepository.findById(request.getTreatmentSessionId())
                        .orElseThrow(() -> new NotFoundException("Không tìm thấy giai đoạn điều trị (TreatmentSession)"));
                if (linkedSession.getStatus() == 2) {
                    throw new BadRequestException("Không thể lập khoản thu cho buổi điều trị đã bỏ qua");
                }
                if (!linkedSession.getTreatmentPlan().getPatientProfile().getPatientProfileId()
                        .equals(booking.getPatientProfile().getPatientProfileId())) {
                    throw new AccessDeniedException("Buổi điều trị không thuộc bệnh nhân của ca khám");
                }
            }
        }

        // Nếu đã có invoice thì trả về luôn, không tạo mới (mỗi booking tối đa 1 invoice)
        final PaymentSchedule finalLinkedSchedule = linkedSchedule;
        final TreatmentSession finalLinkedSession = linkedSession;
        return invoiceRepository
                .findActiveByBookingId(bookingId)
                .map(this::toResponse)
                .orElseGet(() -> {
                    // Tạo invoice DRAFT mới
                    Invoice invoice = Invoice.builder()
                            .invoiceId(UUID.randomUUID().toString())
                            .booking(booking)
                            .deposit(false)
                            .status(0) // DRAFT
                            .totalAmount(BigDecimal.ZERO)
                            .discountAmount(BigDecimal.ZERO)
                            .finalAmount(BigDecimal.ZERO)
                            .paymentSchedule(finalLinkedSchedule)
                            .treatmentSession(finalLinkedSession)
                            .build();
                    invoiceRepository.save(invoice);
                    return toResponse(invoice);
                });
    }

    // ── Bác sĩ thêm dịch vụ vào invoice DRAFT, cập nhật total_amount
    @Override
    @Transactional
    public InvoiceResponse addItem(String invoiceId, AddInvoiceItemRequest request, String staffId) {
        Invoice invoice = findInvoiceOrThrow(invoiceId);

        // Chỉ được thêm item khi invoice đang DRAFT
        if (invoice.getStatus() != 0) {
            throw new BadRequestException("Chỉ được thêm dịch vụ khi hóa đơn đang ở trạng thái DRAFT");
        }
        validateDoctorOwnership(invoice.getBooking(), staffId);

        // Resolve tên dịch vụ: nếu có serviceId thì lấy từ DB, không thì dùng description tự do
        DentalService dentalService = null;
        String description = request.getDescription();
        if (request.getServiceId() != null && !request.getServiceId().isBlank()) {
            dentalService = dentalServiceRepository.findById(
                            Integer.parseInt(request.getServiceId()))
                    .orElseThrow(() -> new NotFoundException("Không tìm thấy dịch vụ"));
            // Ưu tiên tên dịch vụ từ DB nếu description không được truyền
            if (description == null || description.isBlank()) {
                description = dentalService.getServiceName();
            }
        }

        BigDecimal subtotal = request.getUnitPrice()
                .multiply(BigDecimal.valueOf(request.getQuantity()));

        InvoiceItem item = InvoiceItem.builder()
                .invoiceItemId(UUID.randomUUID().toString())
                .invoice(invoice)
                .service(dentalService)
                .description(description)
                .unitPrice(request.getUnitPrice())
                .quantity(request.getQuantity())
                .subtotal(subtotal)
                .build();
        invoiceItemRepository.save(item);

        // Cập nhật total_amount trên invoice
        invoice.getItems().add(item);
        recalcTotal(invoice);
        invoiceRepository.save(invoice);

        return toResponse(invoice);
    }

    // ── Bác sĩ xoá dịch vụ khỏi invoice DRAFT, cập nhật lại total_amount
    @Override
    @Transactional
    public InvoiceResponse removeItem(String invoiceId, String itemId, String staffId) {
        Invoice invoice = findInvoiceOrThrow(invoiceId);

        if (invoice.getStatus() != 0) {
            throw new BadRequestException("Chỉ được xoá dịch vụ khi hóa đơn đang ở trạng thái DRAFT");
        }
        validateDoctorOwnership(invoice.getBooking(), staffId);

        InvoiceItem item = invoiceItemRepository.findById(itemId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy dịch vụ trong hóa đơn"));

        // Kiểm tra item thuộc invoice này
        if (!item.getInvoice().getInvoiceId().equals(invoiceId)) {
            throw new BadRequestException("Dịch vụ không thuộc hóa đơn này");
        }

        invoice.getItems().remove(item);
        invoiceItemRepository.delete(item);
        recalcTotal(invoice);
        invoiceRepository.save(invoice);

        return toResponse(invoice);
    }

    // ── Bác sĩ chốt hóa đơn: DRAFT → PENDING
    // Không còn cọc; luồng do bác sĩ chọn quyết định thời điểm Booking chờ thu.
    @Override
    @Transactional
    public InvoiceResponse confirmInvoice(String bookingId, String staffId,
                                          InvoiceCollectionFlow collectionFlow, String idempotencyKey) {
        Booking booking = bookingRepository.findByIdWithLock(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking: " + bookingId));
        validateDoctorOwnership(booking, staffId);

        var idempotency = idempotencyService.begin(
                staffId, "DOCTOR_CONFIRM_INVOICE", idempotencyKey,
                "bookingId=" + bookingId + "&collectionFlow=" + collectionFlow);
        Invoice invoice = invoiceRepository.findMainByBookingIdWithLock(bookingId)
                .orElseThrow(() -> new BadRequestException("Booking chưa có Invoice DRAFT"));
        if (idempotency.replay()) {
            return toResponse(invoice);
        }
        if (collectionFlow == null || collectionFlow == InvoiceCollectionFlow.SCHEDULE_ONLY) {
            throw new BadRequestException("Bác sĩ phải chọn thời điểm thu tiền cho ca khám");
        }
        if (booking.getBookingStatus() != 3
                && !(booking.getBookingStatus() == 7 && booking.getClinicalCompletedAt() != null)) {
            throw new ConflictException("STATE_CONFLICT: Booking không còn ở trạng thái lập khoản thu");
        }
        if (collectionFlow == InvoiceCollectionFlow.PRE_PROCEDURE
                && booking.getClinicalCompletedAt() != null) {
            throw new ConflictException("Ca đã hoàn thành chuyên môn, không thể chọn thu trước thủ thuật");
        }
        if (invoice.getStatus() != 0) {
            throw new ConflictException("STATE_CONFLICT: Invoice không còn ở trạng thái DRAFT");
        }

        // Phải có ít nhất 1 item trước khi chốt
        if (invoice.getItems().isEmpty()) {
            throw new BadRequestException("Hóa đơn phải có ít nhất một dịch vụ trước khi chốt");
        }

        // Không còn cọc: discount luôn 0, final = total
        invoice.setDiscountAmount(BigDecimal.ZERO);
        invoice.setFinalAmount(invoice.getTotalAmount());
        invoice.setStatus(1); // PENDING
        invoice.setCollectionFlow(collectionFlow);
        invoiceRepository.save(invoice);

        LocalDateTime now = LocalDateTime.now();
        if (collectionFlow == InvoiceCollectionFlow.PRE_PROCEDURE) {
            queueCommandService.pauseForPayment(booking, now);
            moveBookingToWaitingPayment(booking,
                    accountRepository.findByStaff_StaffId(staffId).orElse(null),
                    "Bác sĩ gửi bệnh nhân thu trước thủ thuật");
        } else if (booking.getClinicalCompletedAt() != null && booking.getBookingStatus() == 3) {
            queueCommandService.markCompleted(booking, now);
            moveBookingToWaitingPayment(booking,
                    accountRepository.findByStaff_StaffId(staffId).orElse(null),
                    "Bác sĩ đã hoàn thành chuyên môn, chờ thu tiền");
        }
        idempotencyService.succeed(idempotency, "INVOICE", invoice.getInvoiceId());

        return toResponse(invoice);
    }

    // Bác sĩ chọn rõ luồng cho Invoice cũ; không suy đoán từ WAITING_PAYMENT.
    @Override
    @Transactional
    public InvoiceResponse classifyLegacyPendingInvoice(String bookingId, String staffId,
                                                         InvoiceCollectionFlow collectionFlow,
                                                         String idempotencyKey) {
        Booking booking = bookingRepository.findByIdWithLock(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking"));
        validateDoctorOwnership(booking, staffId);
        var idempotency = idempotencyService.begin(staffId, "DOCTOR_CLASSIFY_LEGACY_INVOICE",
                idempotencyKey, "bookingId=" + bookingId + "&collectionFlow=" + collectionFlow);
        Invoice invoice = invoiceRepository.findMainByBookingIdWithLock(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy Invoice đang hiệu lực"));
        if (idempotency.replay()) return toResponse(invoice);
        if (collectionFlow == null || collectionFlow == InvoiceCollectionFlow.SCHEDULE_ONLY
                || booking.getBookingStatus() != 7 || booking.getClinicalCompletedAt() != null
                || invoice.getStatus() != 1 || invoice.getCollectionFlow() != null) {
            throw new ConflictException("Chỉ có thể phân loại Invoice PENDING cũ đang chờ thu");
        }
        invoice.setCollectionFlow(collectionFlow);
        invoiceRepository.save(invoice);
        idempotencyService.succeed(idempotency, "INVOICE", invoice.getInvoiceId());
        return toResponse(invoice);
    }

    // ── Chỉ Admin (vai trò thu ngân) gọi: xác nhận đã thu tiền, PENDING → PAID
    // Ghi nhận cashierAccountId và chuyển Booking theo luồng thu của ca khám.
    @Override
    @Transactional
    public InvoiceResponse markPaid(String invoiceId, Integer paymentMethod,
                                    String cashierAccountId, String idempotencyKey) {
        if (paymentMethod == null || paymentMethod != PaymentMethod.OFFLINE.ordinal()) {
            throw new BadRequestException("Endpoint thu ngân chỉ xác nhận phương thức OFFLINE");
        }
        Invoice existingInvoice = invoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy hóa đơn: " + invoiceId));
        bookingRepository.findByIdWithLock(existingInvoice.getBooking().getBookingId())
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking của hóa đơn"));
        Invoice lockedInvoice = invoiceRepository.findByIdForPaymentCompletion(invoiceId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy hóa đơn: " + invoiceId));
        // Hóa đơn đã nạp ở findById trước khi chờ khóa; query khóa trả lại đúng bản đó trong
        // persistence context. Đọc lại từ DB để replay trả trạng thái đã commit (DEF-02).
        entityManager.refresh(lockedInvoice);
        var idempotency = idempotencyService.begin(
                cashierAccountId,
                "CASHIER_MARK_PAID_OFFLINE",
                idempotencyKey,
                "invoiceId=" + invoiceId + "&paymentMethod=" + paymentMethod);
        if (idempotency.replay()) {
            return toResponse(lockedInvoice);
        }
        Invoice completed = paymentCompletionService.completeOffline(invoiceId, cashierAccountId);
        idempotencyService.succeed(idempotency, "INVOICE", invoiceId);
        return toResponse(completed);
    }

    // Hủy Invoice PENDING; giữ mốc chuyên môn để bác sĩ có thể lập lại khoản thu.
    @Override
    @Transactional
    public InvoiceResponse cancelPendingInvoice(String invoiceId, String cashierAccountId,
                                                String idempotencyKey) {
        Invoice existingInvoice = invoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy hóa đơn: " + invoiceId));
        Booking booking = bookingRepository.findByIdWithLock(existingInvoice.getBooking().getBookingId())
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking của hóa đơn"));
        Invoice invoice = invoiceRepository.findByIdForPaymentCompletion(invoiceId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy hóa đơn: " + invoiceId));
        // Đọc lại sau khi khóa, cùng lý do với markPaid (DEF-02)
        entityManager.refresh(invoice);
        var idempotency = idempotencyService.begin(
                cashierAccountId,
                "CASHIER_CANCEL_PENDING_INVOICE",
                idempotencyKey,
                "invoiceId=" + invoiceId);
        if (idempotency.replay()) {
            return toResponse(invoice);
        }
        if (invoice.getStatus() != 1 || (booking.getBookingStatus() != 7
                && booking.getBookingStatus() != 3)) {
            throw new ConflictException(
                    "STATE_CONFLICT: Chỉ có thể hủy Invoice PENDING của ca chưa DONE");
        }
        if (paymentTransactionRepository.existsByInvoice_InvoiceIdAndStatusAndExpiresAtAfter(
                invoiceId, PaymentTransactionStatus.PENDING, LocalDateTime.now())) {
            throw new ConflictException("Đang có giao dịch VNPay chờ kết quả, chưa thể hủy hóa đơn");
        }

        int previousBookingStatus = booking.getBookingStatus();
        invoice.setStatus(3);
        invoiceRepository.save(invoice);
        // Ca đã xong chuyên môn giữ trạng thái chờ để bác sĩ lập lại khoản thu.
        if (booking.getBookingStatus() == 7 && booking.getClinicalCompletedAt() == null) {
            booking.setBookingStatus(3);
            bookingRepository.save(booking);
            if (invoice.getCollectionFlow() == InvoiceCollectionFlow.PRE_PROCEDURE
                    || invoice.getCollectionFlow() == null) {
                queueCommandService.resumeAfterPayment(booking, LocalDateTime.now());
            }
        }

        Account cashier = accountRepository.findById(cashierAccountId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản thu ngân"));
        if (previousBookingStatus == 7 && booking.getBookingStatus() == 3) {
            bookingStatusHistoryRepository.save(BookingStatusHistory.builder()
                    .id(UUID.randomUUID().toString())
                    .booking(booking)
                    .oldStatus(7)
                    .newStatus(3)
                    .changedBy(cashier)
                    .note("Thu ngân hủy Invoice PENDING để bác sĩ lập lại khoản thu")
                    .build());
        }
        idempotencyService.succeed(idempotency, "INVOICE", invoiceId);
        // Chỉ phát khi hủy Invoice thật sự đưa Booking về IN_PROGRESS.
        if (previousBookingStatus != booking.getBookingStatus()) {
            bookingSsePublisher.publishArrivalsChanged(booking.getBookingId(), booking.getBookingStatus(),
                    booking.getDoctorSchedule().getDoctor().getStaffId());
        }
        return toResponse(invoice);
    }

    // ── Thu ngân tạo Invoice chính thức từ ServiceOrder được bác sĩ gửi sang
    // Tạo Invoice PENDING ngay, không qua DRAFT. ServiceOrder được đánh dấu COMPLETED.
    // Booking chỉ chờ thu ngay khi bác sĩ đã chọn thu trước thủ thuật.
    @Override
    @Transactional
    public InvoiceResponse createInvoiceFromServiceOrder(CreateInvoiceFromServiceOrderRequest request, String cashierAccountId) {
        Account cashier = accountRepository.findById(cashierAccountId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản thu ngân"));
        ServiceOrder order = serviceOrderRepository.findById(request.getServiceOrderId())
            .orElseThrow(() -> new NotFoundException("Không tìm thấy phiếu chỉ định"));

        // Chỉ xử lý phiếu đang SENT (1) — phiếu DRAFT hoặc đã xử lý không hợp lệ
        if (order.getStatus() != 1) {
            throw new BadRequestException("Chỉ có thể tạo hóa đơn từ phiếu đang ở trạng thái SENT");
        }
        if (order.getItems().isEmpty()) {
            throw new BadRequestException("Phiếu chỉ định không có khoản thu");
        }

        Booking booking = bookingRepository.findByIdWithLock(order.getBooking().getBookingId())
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking của phiếu chỉ định"));

        // Kiểm tra booking chưa có Invoice để tránh tạo trùng
        invoiceRepository.findActiveByBookingId(booking.getBookingId())
            .ifPresent(existing -> {
                throw new ConflictException("Booking này đã có hóa đơn. Mã hóa đơn: " + existing.getInvoiceId());
            });

        // Xây dựng map override giá: serviceOrderItemId → unitPrice thu ngân xác nhận
        java.util.Map<String, BigDecimal> overrideMap = new java.util.HashMap<>();
        if (request.getItemOverrides() != null) {
            for (CreateInvoiceFromServiceOrderRequest.ItemOverride ov : request.getItemOverrides()) {
                overrideMap.put(ov.getServiceOrderItemId(), ov.getUnitPrice());
            }
        }

        if (order.getCollectionFlow() == null
                || order.getCollectionFlow() == InvoiceCollectionFlow.SCHEDULE_ONLY) {
            throw new ConflictException("Bác sĩ chưa chọn thời điểm thu tiền cho phiếu chỉ định");
        }
        if (booking.getBookingStatus() != 3) {
            throw new ConflictException("Ca khám không còn ở trạng thái lập khoản thu");
        }

        // Tạo Invoice PENDING ngay, không qua DRAFT
        Invoice invoice = Invoice.builder()
            .invoiceId(UUID.randomUUID().toString())
            .booking(booking)
            .deposit(false)
            .status(1) // PENDING
            .collectionFlow(order.getCollectionFlow())
            .discountAmount(request.getDiscountAmount() != null ? request.getDiscountAmount() : BigDecimal.ZERO)
            .totalAmount(BigDecimal.ZERO)
            .finalAmount(BigDecimal.ZERO)
            .note(request.getNote())
            .build();

        // Set service_order_id để trace ngược về phiếu chỉ định nếu cần
        invoice.setServiceOrder(order);
        invoiceRepository.save(invoice);

        // Copy từng item từ ServiceOrderItem sang InvoiceItem
        // Nếu thu ngân override giá thì dùng giá override, ngược lại dùng estimated_price của bác sĩ
        BigDecimal total = BigDecimal.ZERO;
        for (ServiceOrderItem soi : order.getItems()) {
            BigDecimal unitPrice = overrideMap.getOrDefault(soi.getServiceOrderItemId(), soi.getEstimatedPrice());
            BigDecimal subtotal = unitPrice.multiply(BigDecimal.valueOf(soi.getQuantity()));
            total = total.add(subtotal);

            InvoiceItem item = InvoiceItem.builder()
                .invoiceItemId(UUID.randomUUID().toString())
                .invoice(invoice)
                .service(soi.getService())
                .description(soi.getDescription())
                .unitPrice(unitPrice)
                .quantity(soi.getQuantity())
                .subtotal(subtotal)
                .build();
            invoiceItemRepository.save(item);
            invoice.getItems().add(item);
        }

        // Tính lại total và final sau khi đã có hết item
        BigDecimal discount = invoice.getDiscountAmount();
        BigDecimal finalAmount = total.subtract(discount).max(BigDecimal.ZERO);
        invoice.setTotalAmount(total);
        invoice.setFinalAmount(finalAmount);
        invoiceRepository.save(invoice);

        // Đánh dấu ServiceOrder = COMPLETED (2)
        order.setStatus(2);
        serviceOrderRepository.save(order);

        if (order.getCollectionFlow() == InvoiceCollectionFlow.PRE_PROCEDURE) {
            queueCommandService.pauseForPayment(booking, LocalDateTime.now());
            moveBookingToWaitingPayment(booking, cashier,
                    "Phiếu chỉ định thu trước thủ thuật đã thành Invoice");
        }

        return toResponse(invoice);
    }

    // Thu ngân tạo Invoice từ một kỳ PaymentSchedule của TreatmentPlan (BRACES):
    // Invoice kỳ thu được hoàn tất OFFLINE trong một transaction, không đổi Booking.
    @Override
    @Transactional
    public InvoiceResponse createInvoiceFromPaymentSchedule(String paymentScheduleId,
                                                            Integer paymentMethod,
                                                            String cashierAccountId) {
        PaymentSchedule schedule = paymentScheduleRepository.findById(paymentScheduleId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy kỳ thanh toán"));

        // Kỳ PENDING (0) và OVERDUE (2) đều được thu; quá hạn chỉ là cảnh báo, không chặn thu tiền.
        // Chỉ chặn kỳ đã PAID (1) để không thu trùng.
        if (schedule.getStatus() == 1) {
            throw new BadRequestException("Kỳ thanh toán này đã được thu trước đó, không thể thu lại");
        }

        TreatmentPlan plan = schedule.getTreatmentPlan();

        // Tìm booking đang IN_PROGRESS(3) hoặc WAITING_PAYMENT(7) của bệnh nhân này
        // để gắn invoice vào — bệnh nhân phải đang có buổi khám hôm nay khi trả kỳ
        String profileId = plan.getPatientProfile().getPatientProfileId();
        Booking booking = bookingRepository
                .findFirstByPatientProfile_PatientProfileIdAndBookingStatusInOrderByCreatedAtDesc(
                        profileId, List.of(3, 7))
                .orElseGet(() -> bookingRepository
                        .findFirstByPatientProfile_PatientProfileIdOrderByCreatedAtDesc(profileId)
                        .orElseThrow(() -> new NotFoundException("Không tìm thấy booking liên quan đến kế hoạch điều trị này")));
        if (invoiceRepository.findActiveByBookingId(booking.getBookingId()).isPresent()) {
            throw new ConflictException("Booking đã có Invoice đang hiệu lực, cần chọn ca khám khác cho kỳ thu");
        }

        BigDecimal amount = schedule.getAmount();

        // Tạo Invoice PENDING trước, sau đó hoàn tất qua PaymentCompletionService.
        Invoice invoice = Invoice.builder()
                .invoiceId(UUID.randomUUID().toString())
                .booking(booking)
                .paymentSchedule(schedule)
                .deposit(false)
                .status(1) // PENDING
                .collectionFlow(InvoiceCollectionFlow.SCHEDULE_ONLY)
                .discountAmount(BigDecimal.ZERO)
                .totalAmount(amount)
                .finalAmount(amount)
                .build();
        invoiceRepository.save(invoice);

        // Tạo 1 InvoiceItem mô tả kỳ thanh toán
        InvoiceItem item = InvoiceItem.builder()
                .invoiceItemId(UUID.randomUUID().toString())
                .invoice(invoice)
                .service(null)
                .description(schedule.getSessionLabel())
                .unitPrice(amount)
                .quantity(1)
                .subtotal(amount)
                .build();
        invoiceItemRepository.save(item);
        invoice.getItems().add(item);

        if (paymentMethod == null || paymentMethod != PaymentMethod.OFFLINE.ordinal()) {
            throw new BadRequestException("Thu kỳ thanh toán tại quầy chỉ hỗ trợ OFFLINE");
        }
        return toResponse(paymentCompletionService.completeOffline(invoice.getInvoiceId(), cashierAccountId));
    }

    // ── Danh sách invoice đang PENDING, phục vụ trang Thu ngân, lọc theo tên bệnh nhân/booking_code và tùy chọn theo ngày chốt hóa đơn
    @Override
    public Page<InvoiceResponse> getPendingInvoices(String keyword, LocalDate date, Pageable pageable) {
        String normalizedKeyword = (keyword == null || keyword.isBlank()) ? null : keyword.trim();
        return invoiceRepository.findPendingInvoices(normalizedKeyword, date, pageable)
                .map(this::toResponse);
    }

    // ── Danh sách invoice đã PAID, phục vụ tab "Đã thu" của trang Thu ngân, lọc theo tên bệnh nhân/booking_code và tùy chọn theo ngày thu tiền
    @Override
    public Page<InvoiceResponse> getPaidInvoices(String keyword, LocalDate date, Pageable pageable) {
        String normalizedKeyword = (keyword == null || keyword.isBlank()) ? null : keyword.trim();
        return invoiceRepository.findPaidInvoices(normalizedKeyword, date, pageable)
                .map(this::toResponse);
    }

    // PRIVATE HELPERS

    // Đưa ca sang chờ thu và ghi lịch sử đúng người chọn luồng.
    private void moveBookingToWaitingPayment(Booking booking, Account actor, String note) {
        int oldStatus = booking.getBookingStatus();
        if (oldStatus == 7) return;
        booking.setBookingStatus(7);
        bookingRepository.save(booking);
        bookingStatusHistoryRepository.save(BookingStatusHistory.builder()
                .id(UUID.randomUUID().toString())
                .booking(booking)
                .oldStatus(oldStatus)
                .newStatus(7)
                .changedBy(actor)
                .note(note)
                .build());
        // Chuyển sang WAITING_PAYMENT chỉ báo sau commit của transaction gọi helper này.
        bookingSsePublisher.publishArrivalsChanged(booking.getBookingId(), booking.getBookingStatus(),
                booking.getDoctorSchedule().getDoctor().getStaffId());
    }

    // Tính lại total_amount từ tất cả item hiện có trong invoice, final theo total vì không còn discount
    private void recalcTotal(Invoice invoice) {
        BigDecimal total = invoice.getItems().stream()
                .map(InvoiceItem::getSubtotal)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        invoice.setTotalAmount(total);
        invoice.setFinalAmount(total);
    }

    // Kiểm tra bác sĩ có sở hữu lịch của booking này không
    private void validateDoctorOwnership(Booking booking, String staffId) {
        String scheduleStaffId = booking.getDoctorSchedule().getDoctor().getStaffId();
        if (!scheduleStaffId.equals(staffId)) {
            throw new AccessDeniedException("Bạn không có quyền thao tác với hóa đơn này");
        }
    }

    private Booking findBookingOrThrow(String bookingId) {
        return bookingRepository.findById(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking"));
    }

    private Invoice findInvoiceOrThrow(String invoiceId) {
        return invoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy hóa đơn"));
    }

    // Nạp font Roboto từ classpath (resources/fonts) để PDF hiển thị đúng dấu tiếng Việt.
    // để máy người đọc không cần cài font Roboto vẫn xem được đúng dấu.
    private BaseFont loadVietnameseBaseFont() {
        try (InputStream is = new ClassPathResource("fonts/Roboto-Regular.ttf").getInputStream()) {
            byte[] fontBytes = is.readAllBytes();
            return BaseFont.createFont("Roboto-Regular.ttf", BaseFont.IDENTITY_H, BaseFont.EMBEDDED,
                    true, fontBytes, null);
        } catch (IOException | DocumentException ex) {
            throw new BadRequestException("Khong the nap font tieng Viet de xuat PDF: " + ex.getMessage());
        }
    }

    // Map Invoice entity → InvoiceResponse DTO
    private InvoiceResponse toResponse(Invoice invoice) {
        List<InvoiceItemResponse> itemResponses = invoice.getItems().stream()
                .map(item -> InvoiceItemResponse.builder()
                        .invoiceItemId(item.getInvoiceItemId())
                        .serviceId(item.getService() != null
                                ? String.valueOf(item.getService().getServiceId()) : null)
                        .serviceName(item.getService() != null
                                ? item.getService().getServiceName() : null)
                        .description(item.getDescription())
                        .unitPrice(item.getUnitPrice())
                        .quantity(item.getQuantity())
                        .subtotal(item.getSubtotal())
                        .build())
                .toList();

        return InvoiceResponse.builder()
                .invoiceId(invoice.getInvoiceId())
                .bookingId(invoice.getBooking().getBookingId())
                .bookingCode(invoice.getBooking().getBookingCode())
                .patientName(invoice.getBooking().getPatientProfile().getPatient().getFullName())
                .patientCode(invoice.getBooking().getPatientProfile().getPatient().getPatientCode())
                .patientPhone(invoice.getBooking().getPatientProfile().getPatient().getPhoneNumber())
                .deposit(invoice.isDeposit())
                .status(invoice.getStatus())
                .collectionFlow(invoice.getCollectionFlow())
                .bookingStatus(invoice.getBooking().getBookingStatus())
                .clinicalCompletedAt(invoice.getBooking().getClinicalCompletedAt())
                .paymentMethod(invoice.getPaymentMethod())
                .totalAmount(invoice.getTotalAmount())
                .discountAmount(invoice.getDiscountAmount())
                .finalAmount(invoice.getFinalAmount())
                .note(invoice.getNote())
                .paidAt(invoice.getPaidAt())
                .createdAt(invoice.getCreatedAt())
                .items(itemResponses)
                .paymentScheduleId(invoice.getPaymentSchedule() != null
                        ? invoice.getPaymentSchedule().getPaymentScheduleId() : null)
                .treatmentSessionId(invoice.getTreatmentSession() != null
                        ? invoice.getTreatmentSession().getTreatmentSessionId() : null)
                .build();
    }

    // ── Xuất phiếu khám PDF cho bác sĩ sau khi chốt hóa đơn — không đổi trạng thái
    @Override
    public byte[] exportMedicalRecordPdf(String bookingId, String staffId) {
        Booking booking = findBookingOrThrow(bookingId);
        validateDoctorOwnership(booking, staffId);

        MedicalRecord mr = medicalRecordRepository.findByBookingId(bookingId)
                .orElseThrow(() -> new NotFoundException("Chưa có phiếu khám cho lịch này"));

        List<RecordEntry> entries = recordEntryRepository
                .findByMedicalRecordId(mr.getMedicalRecordId());

        try (ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            Document doc = new Document(PageSize.A4, 50, 50, 60, 50);
            PdfWriter.getInstance(doc, baos);
            doc.open();

            // Font Roboto Unicode — nhúng trong PDF, hiển thị đúng dấu tiếng Việt
            BaseFont bf = loadVietnameseBaseFont();
            Font fontTitle  = new Font(bf, 16, Font.BOLD, Color.BLACK);
            Font fontHeader = new Font(bf, 11, Font.BOLD, Color.BLACK);
            Font fontNormal = new Font(bf, 10, Font.NORMAL, Color.BLACK);
            Font fontSmall  = new Font(bf, 9, Font.NORMAL, new Color(90, 90, 90));

            DateTimeFormatter dtf = DateTimeFormatter.ofPattern("dd/MM/yyyy");

            // Tiêu đề phòng khám
            Paragraph clinicName = new Paragraph("PHÒNG KHÁM NHA KHOA ANDYSMILE", fontTitle);
            clinicName.setAlignment(Element.ALIGN_CENTER);
            doc.add(clinicName);

            Paragraph docTitle = new Paragraph("PHIẾU KHÁM BỆNH", fontHeader);
            docTitle.setAlignment(Element.ALIGN_CENTER);
            docTitle.setSpacingBefore(4);
            doc.add(docTitle);

            doc.add(new Paragraph(" "));

            // Thông tin booking
            DoctorSchedule schedule = booking.getDoctorSchedule();
            String doctorName = mr.getDoctor() != null ? mr.getDoctor().getFullName() : "N/A";
            String patientName = mr.getPatientProfile().getPatient().getFullName();
            String patientCode = mr.getPatientProfile().getPatient().getPatientCode();
            String visitDate = schedule != null
                    ? schedule.getWorkDate().format(dtf) : dtf.format(java.time.LocalDate.now());

            PdfPTable infoTable = new PdfPTable(4);
            infoTable.setWidthPercentage(100);
            infoTable.setSpacingBefore(4);
            addInfoCell(infoTable, "Mã phiếu:", booking.getBookingCode(), fontSmall, fontNormal);
            addInfoCell(infoTable, "Ngày khám:", visitDate, fontSmall, fontNormal);
            addInfoCell(infoTable, "Bệnh nhân:", patientName, fontSmall, fontNormal);
            addInfoCell(infoTable, "Mã BN:", patientCode, fontSmall, fontNormal);
            addInfoCell(infoTable, "Bác sĩ:", doctorName, fontSmall, fontNormal);
            addInfoCell(infoTable, "Loại dịch vụ:", serviceTypeLabel(mr.getServiceType()), fontSmall, fontNormal);
            doc.add(infoTable);

            doc.add(new Paragraph(" "));

            // Chẩn đoán
            Paragraph diagLabel = new Paragraph("Chẩn đoán ban đầu:", fontHeader);
            doc.add(diagLabel);
            doc.add(new Paragraph(mr.getInitialDiagnosis() != null ? mr.getInitialDiagnosis() : "Chờ cập nhật", fontNormal));

            if (mr.getToothPosition() != null) {
                doc.add(new Paragraph("Vị trí răng (FDI): " + mr.getToothPosition(), fontNormal));
            }
            if (mr.getReExaminationDate() != null) {
                doc.add(new Paragraph("Ngày tái khám: " + mr.getReExaminationDate().format(dtf), fontNormal));
            }

            // Chi tiết các lần khám
            if (!entries.isEmpty()) {
                doc.add(new Paragraph(" "));
                Paragraph entryTitle = new Paragraph("CHI TIẾT KHÁM (" + entries.size() + " lần)", fontHeader);
                doc.add(entryTitle);

                for (RecordEntry e : entries) {
                    doc.add(new Paragraph("--- Lần khám #" + e.getEntryOrder()
                            + " (" + e.getVisitDate().format(dtf) + ") ---", fontSmall));
                    if (e.getChiefComplaint() != null)
                        doc.add(new Paragraph("Lý do khám: " + e.getChiefComplaint(), fontNormal));
                    if (e.getExaminationNote() != null)
                        doc.add(new Paragraph("Khám lâm sàng: " + e.getExaminationNote(), fontNormal));
                    if (e.getTreatmentNote() != null)
                        doc.add(new Paragraph("Xử trí: " + e.getTreatmentNote(), fontNormal));
                    if (e.getUsedMaterials() != null)
                        doc.add(new Paragraph("Vật liệu: " + e.getUsedMaterials(), fontNormal));
                    if (e.getReExaminationDate() != null)
                        doc.add(new Paragraph("Hẹn tái khám: " + e.getReExaminationDate().format(dtf), fontNormal));
                }
            }

            doc.close();
            return baos.toByteArray();
        } catch (Exception ex) {
            throw new BadRequestException("Xuat phieu kham PDF that bai: " + ex.getMessage());
        }
    }

    // ── Admin xuất hóa đơn PDF không kiểm tra ownership bác sĩ — dùng cho trang Thu ngân
    @Override
    public byte[] exportInvoicePdfForAdmin(String invoiceId) {
        Invoice invoice = findInvoiceOrThrow(invoiceId);
        return buildInvoicePdfBytes(invoice);
    }

    // ── Xuất hóa đơn tạm tính PDF cho bác sĩ sau khi chốt — không đổi trạng thái
    @Override
    public byte[] exportInvoicePdf(String invoiceId, String staffId) {
        Invoice invoice = findInvoiceOrThrow(invoiceId);
        validateDoctorOwnership(invoice.getBooking(), staffId);

        if (invoice.getStatus() < 1) {
            throw new BadRequestException("Chi duoc xuat PDF khi hoa don da chot (PENDING tro len)");
        }

        return buildInvoicePdfBytes(invoice);
    }

    // Helper dùng chung: sinh bytes PDF hóa đơn từ Invoice entity — không phụ thuộc role
    private byte[] buildInvoicePdfBytes(Invoice invoice) {
        try (ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            Document doc = new Document(PageSize.A4, 50, 50, 60, 50);
            PdfWriter.getInstance(doc, baos);
            doc.open();

            BaseFont bf = loadVietnameseBaseFont();
            Font fontTitle  = new Font(bf, 16, Font.BOLD, Color.BLACK);
            Font fontHeader = new Font(bf, 11, Font.BOLD, Color.BLACK);
            Font fontNormal = new Font(bf, 10, Font.NORMAL, Color.BLACK);
            Font fontSmall  = new Font(bf, 9, Font.NORMAL, new Color(90, 90, 90));

            DateTimeFormatter dtf = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

            // Tiêu đề phòng khám
            Paragraph clinicName = new Paragraph("PHÒNG KHÁM NHA KHOA ANDYSMILE", fontTitle);
            clinicName.setAlignment(Element.ALIGN_CENTER);
            doc.add(clinicName);

            Paragraph docTitle = new Paragraph("HÓA ĐƠN TẠM TÍNH", fontHeader);
            docTitle.setAlignment(Element.ALIGN_CENTER);
            docTitle.setSpacingBefore(4);
            doc.add(docTitle);

            Paragraph note = new Paragraph("(Phiếu này chưa phải biên nhận đã thu tiền - Thu ngân sẽ xác nhận sau)", fontSmall);
            note.setAlignment(Element.ALIGN_CENTER);
            doc.add(note);

            doc.add(new Paragraph(" "));

            // Thông tin booking
            Booking booking = invoice.getBooking();
            PdfPTable infoTable = new PdfPTable(4);
            infoTable.setWidthPercentage(100);
            addInfoCell(infoTable, "Mã phiếu:", booking.getBookingCode(), fontSmall, fontNormal);
            addInfoCell(infoTable, "Ngày tạo:", invoice.getCreatedAt().format(dtf), fontSmall, fontNormal);
            String patientName = booking.getPatientProfile().getPatient().getFullName();
            addInfoCell(infoTable, "Bệnh nhân:", patientName, fontSmall, fontNormal);
            addInfoCell(infoTable, "Trạng thái:", "Đã chốt - chờ thu ngân", fontSmall, fontNormal);
            doc.add(infoTable);

            doc.add(new Paragraph(" "));

            // Bảng dịch vụ
            Paragraph svcTitle = new Paragraph("DANH SÁCH DỊCH VỤ", fontHeader);
            doc.add(svcTitle);

            PdfPTable svcTable = new PdfPTable(new float[]{4, 2, 1, 2});
            svcTable.setWidthPercentage(100);
            svcTable.setSpacingBefore(6);

            // Header row
            for (String h : new String[]{"Dịch vụ / Mô tả", "Đơn giá", "SL", "Thành tiền"}) {
                PdfPCell cell = new PdfPCell(new Phrase(h, fontHeader));
                cell.setBackgroundColor(new Color(220, 235, 245));
                cell.setPadding(5);
                svcTable.addCell(cell);
            }

            // Data rows
            java.text.NumberFormat nf = java.text.NumberFormat.getNumberInstance(new java.util.Locale("vi", "VN"));
            for (InvoiceItem item : invoice.getItems()) {
                svcTable.addCell(new PdfPCell(new Phrase(item.getDescription(), fontNormal)));
                PdfPCell priceCell = new PdfPCell(new Phrase(nf.format(item.getUnitPrice()), fontNormal));
                priceCell.setHorizontalAlignment(Element.ALIGN_RIGHT);
                svcTable.addCell(priceCell);
                PdfPCell qtyCell = new PdfPCell(new Phrase(String.valueOf(item.getQuantity()), fontNormal));
                qtyCell.setHorizontalAlignment(Element.ALIGN_CENTER);
                svcTable.addCell(qtyCell);
                PdfPCell subCell = new PdfPCell(new Phrase(nf.format(item.getSubtotal()), fontNormal));
                subCell.setHorizontalAlignment(Element.ALIGN_RIGHT);
                svcTable.addCell(subCell);
            }
            doc.add(svcTable);

            // Tổng tiền
            doc.add(new Paragraph(" "));
            Paragraph total = new Paragraph("TỔNG TIỀN CẦN THU: " + nf.format(invoice.getFinalAmount()) + " VND", fontHeader);
            total.setAlignment(Element.ALIGN_RIGHT);
            doc.add(total);

            doc.close();
            return baos.toByteArray();
        } catch (Exception ex) {
            throw new BadRequestException("Xuat hoa don PDF that bai: " + ex.getMessage());
        }
    }

    // Helper: thêm cặp label-value vào PdfPTable 4 cột
    private void addInfoCell(PdfPTable table, String label, String value, Font labelFont, Font valueFont) {
        PdfPCell labelCell = new PdfPCell(new Phrase(label, labelFont));
        labelCell.setBorder(0);
        labelCell.setPadding(3);
        table.addCell(labelCell);
        PdfPCell valueCell = new PdfPCell(new Phrase(value != null ? value : "", valueFont));
        valueCell.setBorder(0);
        valueCell.setPadding(3);
        table.addCell(valueCell);
    }

    // Helper: chuyển serviceType số → nhãn tiếng Việt (font đã nhúng Unicode nên hiển thị đúng dấu)
    private String serviceTypeLabel(int type) {
        return switch (type) {
            case 0 -> "Khám đơn lẻ";
            case 1 -> "Niềng răng";
            case 2 -> "Implant";
            case 3 -> "Tư vấn";
            default -> "Khác";
        };
    }
}
