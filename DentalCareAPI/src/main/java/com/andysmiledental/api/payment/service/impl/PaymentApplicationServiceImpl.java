package com.andysmiledental.api.payment.service.impl;

import com.andysmiledental.api.constant.InvoiceCollectionFlow;
import com.andysmiledental.api.constant.PaymentGateway;
import com.andysmiledental.api.constant.PaymentTransactionStatus;
import com.andysmiledental.api.constant.VnPayChannel;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.Invoice;
import com.andysmiledental.api.entity.PaymentTransaction;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.payment.dto.response.PaymentStartResponse;
import com.andysmiledental.api.payment.dto.response.PaymentStatusResponse;
import com.andysmiledental.api.payment.gateway.PaymentGatewayClient;
import com.andysmiledental.api.payment.gateway.QrCodeGenerator;
import com.andysmiledental.api.payment.service.PaymentApplicationService;
import com.andysmiledental.api.repository.InvoiceRepository;
import com.andysmiledental.api.repository.PaymentTransactionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class PaymentApplicationServiceImpl implements PaymentApplicationService {

    private final InvoiceRepository invoiceRepository;
    private final PaymentTransactionRepository transactionRepository;
    private final PaymentGatewayClient gatewayClient;
    private final QrCodeGenerator qrCodeGenerator;

    // Thời hạn chung cho mã VNPay tại quầy và trang bệnh nhân (mặc định 2 phút), hết hạn thì giao diện tự tạo mã mới.
    @Value("${vnpay.expiry-minutes:2}")
    private int expiryMinutes;

    // Khóa hóa đơn để hai lượt bấm đồng thời chỉ tạo một URL đang hiệu lực.
    // renew = true: thu ngân đổi kênh nên giao dịch đang chờ bị chuyển EXPIRED và tạo mã mới.
    @Override
    @Transactional
    public PaymentStartResponse start(String invoiceId, String accountId, boolean cashier, String clientIp,
                                      VnPayChannel channel, boolean renew) {
        VnPayChannel effectiveChannel = channel == null ? VnPayChannel.LINK : channel;
        Invoice invoice = invoiceRepository.findByIdForPaymentCompletion(invoiceId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy hóa đơn"));
        checkAccess(invoice, accountId, cashier);
        validateCollectible(invoice);

        LocalDateTime now = LocalDateTime.now();
        List<PaymentTransaction> attempts = transactionRepository
                .findByInvoice_InvoiceIdOrderByCreatedAtDesc(invoiceId);
        for (PaymentTransaction attempt : attempts) {
            if (attempt.getStatus() == PaymentTransactionStatus.PENDING) {
                if (!renew && attempt.getExpiresAt().isAfter(now)) {
                    return toStartResponse(attempt, clientIp, effectiveChannel, cashier);
                }
                if (renew && attempt.getExpiresAt().isAfter(now)) {
                    // Link cũ phía VNPay vẫn còn hạn tới vnp_ExpireDate, xem nợ kỹ thuật ND-PAY-01.
                    attempt.setResponseMessage("Thu ngân tạo mã thanh toán mới");
                }
                attempt.setStatus(PaymentTransactionStatus.EXPIRED);
                transactionRepository.save(attempt);
            }
        }

        if (expiryMinutes <= 0) {
            throw new BadRequestException("Thời hạn thanh toán VNPay chưa hợp lệ");
        }
        PaymentTransaction attempt = PaymentTransaction.builder()
                .invoice(invoice)
                .gateway(PaymentGateway.VNPAY)
                .amount(invoice.getFinalAmount())
                .currency("VND")
                .orderInfo("Thanh toan hoa don " + invoice.getInvoiceId())
                .status(PaymentTransactionStatus.PENDING)
                .expiresAt(now.plusMinutes(expiryMinutes))
                .build();
        transactionRepository.saveAndFlush(attempt);
        return toStartResponse(attempt, clientIp, effectiveChannel, cashier);
    }

    // Đọc trạng thái từ database, không suy đoán thành công từ tham số Return URL.
    @Override
    @Transactional(readOnly = true)
    public PaymentStatusResponse getStatus(String reference, String accountId, boolean cashier) {
        PaymentTransaction attempt = transactionRepository.findByRequestReference(reference)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy giao dịch VNPay"));
        checkAccess(attempt.getInvoice(), accountId, cashier);
        PaymentTransactionStatus visibleStatus = attempt.getStatus() == PaymentTransactionStatus.PENDING
                && !attempt.getExpiresAt().isAfter(LocalDateTime.now())
                ? PaymentTransactionStatus.EXPIRED : attempt.getStatus();
        return new PaymentStatusResponse(attempt.getPaymentTransactionId(),
                attempt.getInvoice().getInvoiceId(), attempt.getRequestReference(),
                attempt.getAmount(), visibleStatus, attempt.getInvoice().getStatus());
    }

    // Đảm bảo bệnh nhân chỉ thao tác với hóa đơn thuộc hồ sơ của account đang đăng nhập.
    private void checkAccess(Invoice invoice, String accountId, boolean cashier) {
        if (cashier) return;
        var account = invoice.getBooking().getPatientProfile().getAccount();
        if (account == null || !account.getAccountId().equals(accountId)) {
            throw new AccessDeniedException("Bạn không có quyền xem hóa đơn này");
        }
    }

    // Chỉ hóa đơn đang chờ thu và ca khám đúng giai đoạn mới được mở thanh toán.
    private void validateCollectible(Invoice invoice) {
        if (invoice.getStatus() != 1 || invoice.getFinalAmount() == null
                || invoice.getFinalAmount().signum() <= 0) {
            throw new ConflictException("Hóa đơn không còn chờ thanh toán VNPay");
        }
        Booking booking = invoice.getBooking();
        InvoiceCollectionFlow flow = invoice.getCollectionFlow();
        if (flow == InvoiceCollectionFlow.POST_EXAM) {
            if (booking.getClinicalCompletedAt() == null || booking.getBookingStatus() != 7) {
                throw new ConflictException("Ca khám chưa hoàn thành chuyên môn để thu tiền");
            }
        } else if (flow == InvoiceCollectionFlow.PRE_PROCEDURE) {
            if (booking.getClinicalCompletedAt() != null || booking.getBookingStatus() != 7) {
                throw new ConflictException("Ca khám không còn chờ thu trước thủ thuật");
            }
        } else if (flow != InvoiceCollectionFlow.SCHEDULE_ONLY) {
            throw new ConflictException("Bác sĩ chưa xác nhận luồng thu của hóa đơn");
        }
    }

    // Tạo lại cùng URL từ snapshot đã lưu để thao tác bấm lặp không phát sinh giao dịch mới.
    // Kênh LINK tại quầy kèm ảnh QR chứa URL; bệnh nhân tự thanh toán không cần QR.
    private PaymentStartResponse toStartResponse(PaymentTransaction attempt, String clientIp,
                                                 VnPayChannel channel, boolean cashier) {
        String paymentUrl = gatewayClient.createPaymentUrl(attempt, clientIp, channel.bankCode());
        String qrImage = cashier && channel == VnPayChannel.LINK
                ? qrCodeGenerator.toPngDataUri(paymentUrl) : null;
        return new PaymentStartResponse(attempt.getPaymentTransactionId(), attempt.getRequestReference(),
                paymentUrl, channel, attempt.getExpiresAt(), qrImage);
    }
}
