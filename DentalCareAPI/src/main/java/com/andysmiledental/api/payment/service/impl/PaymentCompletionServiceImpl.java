package com.andysmiledental.api.payment.service.impl;

import com.andysmiledental.api.constant.PaymentMethod;
import com.andysmiledental.api.constant.PaymentTransactionStatus;
import com.andysmiledental.api.constant.InvoiceCollectionFlow;
import com.andysmiledental.api.constant.BookingStatus;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.BookingStatusHistory;
import com.andysmiledental.api.entity.Invoice;
import com.andysmiledental.api.entity.PaymentSchedule;
import com.andysmiledental.api.entity.TreatmentPlan;
import com.andysmiledental.api.entity.TreatmentSession;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.payment.service.PaymentCompletionService;
import com.andysmiledental.api.repository.AccountRepository;
import com.andysmiledental.api.repository.BookingRepository;
import com.andysmiledental.api.repository.BookingStatusHistoryRepository;
import com.andysmiledental.api.repository.InvoiceRepository;
import com.andysmiledental.api.repository.PaymentScheduleRepository;
import com.andysmiledental.api.repository.PaymentTransactionRepository;
import com.andysmiledental.api.repository.TreatmentPlanRepository;
import com.andysmiledental.api.service.interfaces.shared.INotificationService;
import com.andysmiledental.api.service.impl.shared.QueueCommandService;
import com.andysmiledental.api.sse.BookingSsePublisher;
import com.andysmiledental.api.sse.SseEventType;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class PaymentCompletionServiceImpl implements PaymentCompletionService {

    private final InvoiceRepository invoiceRepository;
    private final AccountRepository accountRepository;
    private final BookingRepository bookingRepository;
    private final PaymentScheduleRepository paymentScheduleRepository;
    private final PaymentTransactionRepository paymentTransactionRepository;
    private final TreatmentPlanRepository treatmentPlanRepository;
    private final INotificationService notificationService;
    private final BookingStatusHistoryRepository bookingStatusHistoryRepository;
    private final QueueCommandService queueCommandService;
    private final BookingSsePublisher bookingSsePublisher;
    private final EntityManager entityManager;

    // Hoàn tất thanh toán OFFLINE và ghi nhận tài khoản nhân viên đã thu tiền.
    @Override
    @Transactional
    public Invoice completeOffline(String invoiceId, String cashierAccountId) {
        Account cashier = accountRepository.findById(cashierAccountId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản thu ngân"));
        return complete(invoiceId, PaymentMethod.OFFLINE.ordinal(), cashier);
    }

    // Hoàn tất hóa đơn khi IPN VNPay đã được xác minh ở tầng callback.
    @Override
    @Transactional
    public Invoice completeVnPay(String invoiceId) {
        return complete(invoiceId, PaymentMethod.VNPAY.ordinal(), null);
    }

    // Khóa Invoice và cập nhật toàn bộ trạng thái liên quan trong cùng transaction.
    private Invoice complete(String invoiceId, int paymentMethod, Account cashier) {
        Invoice invoiceSnapshot = invoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy hóa đơn: " + invoiceId));
        if (invoiceSnapshot.getCollectionFlow() != InvoiceCollectionFlow.SCHEDULE_ONLY) {
            bookingRepository.findByIdWithLock(invoiceSnapshot.getBooking().getBookingId())
                    .orElseThrow(() -> new NotFoundException("Không tìm thấy ca khám của hóa đơn"));
        }
        Invoice invoice = invoiceRepository.findByIdForPaymentCompletion(invoiceId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy hóa đơn: " + invoiceId));
        // invoiceSnapshot đã nạp hóa đơn trước khi chờ khóa, query khóa trả lại bản cũ đó.
        // Đọc lại từ DB để kiểm trạng thái đã commit, tránh hoàn tất lần hai hoặc báo lỗi sai (DEF-02).
        entityManager.refresh(invoice);

        if (invoice.getStatus() == 2) {
            return invoice;
        }
        if (invoice.getStatus() != 1) {
            throw new BadRequestException("Chỉ được xác nhận thu tiền khi hóa đơn đang PENDING");
        }
        if (paymentMethod == PaymentMethod.OFFLINE.ordinal()
                && paymentTransactionRepository.existsByInvoice_InvoiceIdAndStatusAndExpiresAtAfter(
                        invoiceId, PaymentTransactionStatus.PENDING, LocalDateTime.now())) {
            throw new ConflictException("Đang có giao dịch VNPay chờ kết quả, chưa thể thu OFFLINE");
        }
        Booking booking = invoice.getBooking();
        if (invoice.getCollectionFlow() == InvoiceCollectionFlow.POST_EXAM) {
            if (booking.getClinicalCompletedAt() == null || booking.getBookingStatus() != 7) {
                throw new ConflictException("Bác sĩ chưa bấm Hoàn thành ca khám, chưa thể thu tiền");
            }
        } else if (invoice.getCollectionFlow() == InvoiceCollectionFlow.PRE_PROCEDURE) {
            if (booking.getClinicalCompletedAt() != null || booking.getBookingStatus() != 7) {
                throw new ConflictException("Ca thu trước thủ thuật không còn chờ thanh toán");
            }
        } else if (invoice.getCollectionFlow() != InvoiceCollectionFlow.SCHEDULE_ONLY) {
            throw new ConflictException("Khoản thu cũ chưa được bác sĩ xác nhận luồng");
        }

        LocalDateTime paidAt = LocalDateTime.now();
        invoice.setStatus(2);
        invoice.setPaymentMethod(paymentMethod);
        invoice.setPaidByAccount(cashier);
        invoice.setPaidAt(paidAt);
        invoiceRepository.save(invoice);

        updateTreatmentProgress(invoice, paidAt);
        if (invoice.getCollectionFlow() != InvoiceCollectionFlow.SCHEDULE_ONLY) {
            updateBookingAndNotify(invoice, paidAt, cashier);
            // Invoice vừa PENDING sang PAID; bác sĩ và tab lịch đến khám nhận sau commit.
            Booking changedBooking = invoice.getBooking();
            String doctorStaffId = changedBooking.getDoctorSchedule().getDoctor().getStaffId();
            String doctorAccountId = accountRepository.findByStaff_StaffId(doctorStaffId)
                    .map(Account::getAccountId).orElse(null);
            bookingSsePublisher.publish(SseEventType.PAYMENT_COMPLETED,
                    changedBooking.getBookingId(),
                    BookingStatus.values()[changedBooking.getBookingStatus()].name(),
                    doctorAccountId, false, false);
        }
        return invoice;
    }

    // Đồng bộ kỳ thanh toán hoặc giai đoạn điều trị được liên kết với Invoice.
    private void updateTreatmentProgress(Invoice invoice, LocalDateTime paidAt) {
        PaymentSchedule schedule = invoice.getPaymentSchedule();
        if (schedule != null) {
            schedule.setStatus(1);
            schedule.setPaidAt(paidAt);
            paymentScheduleRepository.save(schedule);
        }

        TreatmentSession session = invoice.getTreatmentSession();
        TreatmentPlan plan = schedule != null ? schedule.getTreatmentPlan()
                : session != null ? session.getTreatmentPlan() : null;
        if (plan != null) {
            String planId = plan.getTreatmentPlanId();
            plan.setAmountPaid(paymentScheduleRepository.sumPaidAmountByPlanId(planId)
                    .add(invoiceRepository.sumPaidSessionInvoicesByPlanId(planId)));
            if (plan.getAmountPaid().compareTo(plan.getTotalAmount()) >= 0
                    && plan.getCompletedSessions() != null
                    && plan.getTotalSessions() != null
                    && plan.getCompletedSessions() >= plan.getTotalSessions()) {
                plan.setStatus(1);
            }
            treatmentPlanRepository.save(plan);
        }
    }

    // Chuyển Booking sang DONE và chỉ gửi thông báo trong lần hoàn tất đầu tiên.
    private void updateBookingAndNotify(Invoice invoice, LocalDateTime paidAt, Account cashier) {
        Booking booking = invoice.getBooking();
        int oldStatus = booking.getBookingStatus();
        booking.setPaymentStatus(1);
        booking.setPaymentMethod(invoice.getPaymentMethod());
        if (invoice.getCollectionFlow() == InvoiceCollectionFlow.POST_EXAM) {
            booking.setBookingStatus(4);
            booking.setCompletedAt(paidAt);
        } else {
            booking.setBookingStatus(3);
            queueCommandService.resumeAfterPayment(booking, paidAt);
        }
        bookingRepository.save(booking);
        bookingStatusHistoryRepository.save(BookingStatusHistory.builder()
                .id(UUID.randomUUID().toString())
                .booking(booking)
                .oldStatus(oldStatus)
                .newStatus(booking.getBookingStatus())
                .changedBy(cashier)
                .note(invoice.getCollectionFlow() == InvoiceCollectionFlow.POST_EXAM
                        ? (cashier == null ? "VNPay đã thu, ca khám hoàn tất" : "Quầy đã thu, ca khám hoàn tất")
                        : (cashier == null ? "VNPay đã thu trước thủ thuật, trả ca về bác sĩ"
                                : "Quầy đã thu trước thủ thuật, trả ca về bác sĩ"))
                .build());

        if (booking.getPatientProfile().getAccount() != null) {
            notificationService.createNotification(
                    booking.getPatientProfile().getAccount().getAccountId(),
                    "Thanh toán thành công",
                    invoice.getCollectionFlow() == InvoiceCollectionFlow.POST_EXAM
                            ? "Lịch khám " + booking.getBookingCode() + " đã hoàn tất và thanh toán thành công."
                            : "Lịch khám " + booking.getBookingCode()
                                    + " đã thanh toán, vui lòng trở lại bác sĩ để thực hiện thủ thuật.",
                    2,
                    booking.getBookingId()
            );
        }
    }
}
