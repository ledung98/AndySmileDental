package com.andysmiledental.api.service.interfaces.shared;

import com.andysmiledental.api.dto.request.invoice.AddInvoiceItemRequest;
import com.andysmiledental.api.dto.request.invoice.CreateDraftInvoiceRequest;
import com.andysmiledental.api.dto.request.invoice.CreateInvoiceFromServiceOrderRequest;
import com.andysmiledental.api.dto.response.invoice.InvoiceResponse;
import com.andysmiledental.api.constant.InvoiceCollectionFlow;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import java.time.LocalDate;

public interface IInvoiceService {

    // Lấy invoice duy nhất của booking, dùng cho cả doctor lẫn patient (kiểm tra quyền riêng)
    InvoiceResponse getInvoiceByBookingId(String bookingId, String requesterId, boolean isDoctor);

    // Admin (thu ngân) xem invoice của bất kỳ booking nào, không kiểm tra ownership
    InvoiceResponse getInvoiceByBookingIdForAdmin(String bookingId);

    // Bác sĩ tạo invoice DRAFT cho booking đang IN_PROGRESS
    // Nhận kèm request (có thể null) để liên kết với 1 PaymentSchedule/TreatmentSession
    // của TreatmentPlan nếu booking này là FOLLOW_UP phục vụ thu 1 đợt cụ thể
    // Nếu đã có DRAFT thì trả về invoice hiện tại, không tạo mới
    InvoiceResponse createDraft(String bookingId, String staffId, CreateDraftInvoiceRequest request);

    // Bác sĩ thêm một dịch vụ vào invoice DRAFT
    InvoiceResponse addItem(String invoiceId, AddInvoiceItemRequest request, String staffId);

    // Bác sĩ xoá một dịch vụ khỏi invoice DRAFT
    InvoiceResponse removeItem(String invoiceId, String itemId, String staffId);

    // Bác sĩ chốt hóa đơn: DRAFT → PENDING
    // total_amount tính từ tổng item, discount luôn = 0, final = total
    // Đồng thời chuyển booking sang WAITING_PAYMENT (7)
    InvoiceResponse confirmInvoice(String bookingId, String staffId,
                                   InvoiceCollectionFlow collectionFlow, String idempotencyKey);

    // Bác sĩ phân loại Invoice PENDING cũ chưa lưu lựa chọn luồng.
    InvoiceResponse classifyLegacyPendingInvoice(String bookingId, String staffId,
                                                  InvoiceCollectionFlow collectionFlow,
                                                  String idempotencyKey);

    // Chỉ Admin (vai trò thu ngân) gọi: xác nhận đã thu tiền, PENDING → PAID
    // cashierAccountId ghi nhận vào invoice.paidByAccount
    // Sau khi PAID: booking.payment_status=PAID, booking.status=DONE, gửi notification
    InvoiceResponse markPaid(String invoiceId, Integer paymentMethod,
                             String cashierAccountId, String idempotencyKey);

    // Admin hoặc Lễ tân hủy Invoice PENDING và đưa Booking về IN_PROGRESS.
    InvoiceResponse cancelPendingInvoice(String invoiceId, String cashierAccountId,
                                         String idempotencyKey);

    // Thu ngân tạo Invoice chính thức từ ServiceOrder do bác sĩ gửi
    // Copy danh sách item, cho phép điều chỉnh giá, tạo Invoice PENDING ngay (không qua DRAFT)
    // Đồng thời đánh dấu ServiceOrder = COMPLETED và chuyển booking sang WAITING_PAYMENT
    InvoiceResponse createInvoiceFromServiceOrder(CreateInvoiceFromServiceOrderRequest request, String cashierAccountId);

    // Danh sách invoice đang PENDING (việc chờ xử lý của thu ngân)
    // Lọc được theo tên bệnh nhân hoặc booking_code qua keyword, và tùy chọn theo ngày chốt hóa đơn (date = null là xem tất cả)
    Page<InvoiceResponse> getPendingInvoices(String keyword, LocalDate date, Pageable pageable);

    // Thu ngân tạo Invoice từ một kỳ PaymentSchedule của TreatmentPlan (BRACES)
    // Invoice được tạo PENDING ngay, gắn payment_schedule_id, không qua DRAFT
    // Đồng thời đánh dấu PaymentSchedule = PAID, cập nhật amount_paid trong plan
    InvoiceResponse createInvoiceFromPaymentSchedule(String paymentScheduleId, Integer paymentMethod, String cashierAccountId);

    // Danh sách invoice đã PAID (đã thu tiền), phục vụ tab "Đã thu" của trang Thu ngân
    // Lọc được theo tên bệnh nhân hoặc booking_code qua keyword, và tùy chọn theo ngày thu tiền (date = null là xem tất cả)
    Page<InvoiceResponse> getPaidInvoices(String keyword, LocalDate date, Pageable pageable);

    // Xuất phiếu khám dưới dạng PDF bytes — chỉ xuất file, không đổi trạng thái gì
    byte[] exportMedicalRecordPdf(String bookingId, String staffId);

    // Xuất hóa đơn tạm tính dưới dạng PDF bytes — chỉ xuất file, không đổi trạng thái gì
    byte[] exportInvoicePdf(String invoiceId, String staffId);

    // Admin xuất hóa đơn PDF không cần kiểm tra ownership bác sĩ
    byte[] exportInvoicePdfForAdmin(String invoiceId);

}
