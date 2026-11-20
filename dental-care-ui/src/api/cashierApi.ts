import api from "./axios";
import type { ApiResponse, PageResponse } from "../types/common";
import type { InvoiceResponse } from "./invoiceApi";
import type { ServiceOrderResponse } from "./serviceOrderApi";

// Trang Thu ngân (Admin) — danh sách invoice đang PENDING (chờ thu), tìm theo tên bệnh nhân/booking_code
// date dạng "YYYY-MM-DD", không truyền hoặc truyền undefined nghĩa là xem tất cả (kể cả hóa đơn cũ hơn)
export const getPendingInvoices = (params?: {
  page?: number;
  size?: number;
  keyword?: string;
  date?: string;
}) =>
  api.get<ApiResponse<PageResponse<InvoiceResponse>>>(
    "/admin/cashier/invoices",
    { params },
  );

// Trang Thu ngân (Admin) — tab "Đã thu hôm nay": danh sách invoice đã PAID, lọc theo ngày thu tiền (paidAt)
export const getPaidInvoices = (params?: {
  page?: number;
  size?: number;
  keyword?: string;
  date?: string;
}) =>
  api.get<ApiResponse<PageResponse<InvoiceResponse>>>(
    "/admin/cashier/invoices/paid",
    { params },
  );

// Xem chi tiết invoice theo bookingId trước khi thu tiền — Admin xem toàn quyền
export const getInvoiceByBookingIdForAdmin = (bookingId: string) =>
  api.get<ApiResponse<InvoiceResponse>>(
    `/admin/cashier/invoices/booking/${bookingId}`,
  );

// Lễ tân xem hóa đơn theo bookingId — chỉ đọc, dùng trong trang chi tiết ca khám
export const getInvoiceByBookingIdForReceptionist = (bookingId: string) =>
  api.get<ApiResponse<InvoiceResponse>>(
    `/receptionist/patient-management/bookings/${bookingId}/invoice`,
  );

// Xác nhận OFFLINE: PENDING chuyển PAID, tiền mặt và VietQR thủ công đều dùng ordinal 0.
export const markPaidByCashier = (invoiceId: string, idempotencyKey: string) =>
  api.patch<ApiResponse<InvoiceResponse>>(
    `/admin/cashier/invoices/${invoiceId}/mark-paid`,
    null,
    { params: { paymentMethod: 0 }, headers: { "Idempotency-Key": idempotencyKey } },
  );

// Hủy Invoice PENDING và đưa Booking từ WAITING_PAYMENT về IN_PROGRESS.
export const cancelPendingInvoice = (invoiceId: string, idempotencyKey: string) =>
  api.post<ApiResponse<InvoiceResponse>>(
    `/admin/cashier/invoices/${invoiceId}/cancel`,
    undefined,
    { headers: { "Idempotency-Key": idempotencyKey } },
  );

// Thu ngân lấy danh sách phiếu chỉ định SENT (bác sĩ đã gửi, chờ lập hóa đơn)
export const getSentServiceOrders = (params?: {
  page?: number;
  size?: number;
  keyword?: string;
}) =>
  api.get<ApiResponse<PageResponse<ServiceOrderResponse>>>(
    "/admin/service-orders",
    { params },
  );

export interface CreateInvoiceFromServiceOrderRequest {
  serviceOrderId: string;
  // Các giá được thu ngân điều chỉnh theo đúng ServiceOrderItem nguồn.
  itemOverrides: {
    serviceOrderItemId: string;
    unitPrice: number;
  }[];
  discountAmount?: number;
}

// Thu ngân tạo hóa đơn chính thức từ phiếu chỉ định: copy item, cho điều chỉnh giá, tạo PENDING luôn
// Đánh dấu ServiceOrder = COMPLETED, booking chuyển WAITING_PAYMENT
export const createInvoiceFromServiceOrder = (data: CreateInvoiceFromServiceOrderRequest) =>
  api.post<ApiResponse<InvoiceResponse>>(
    "/admin/cashier/invoices/from-service-order",
    data,
  );

// Kiểu dữ liệu một kỳ thanh toán trong kế hoạch trả góp
export interface PaymentScheduleItem {
  paymentScheduleId: string;
  treatmentPlanId: string;
  dueDate: string;
  amount: number;
  sessionLabel: string;
  // 0=PENDING 1=PAID 2=OVERDUE
  status: number;
  paidAt?: string;
}

// Kiểu dữ liệu kế hoạch điều trị hiển thị trong tab "Trả góp" của Thu ngân
export interface TreatmentPlanSummary {
  treatmentPlanId: string;
  patientName: string;
  patientProfileId: string;
  doctorName: string;
  // 0=BRACES 1=IMPLANT 2=OTHER
  planType: number;
  planTitle: string;
  // 0=ACTIVE 1=COMPLETED 2=CANCELLED 3=PAUSED
  status: number;
  totalAmount: number;
  amountPaid: number;
  paymentSchedules: PaymentScheduleItem[];
}

// Tab "Trả góp" — lấy danh sách kế hoạch ACTIVE, tìm theo tên bệnh nhân hoặc tiêu đề plan
export const getActiveTreatmentPlans = (params?: {
  page?: number;
  size?: number;
  keyword?: string;
}) =>
  api.get<ApiResponse<PageResponse<TreatmentPlanSummary>>>(
    "/admin/cashier/treatment-plans",
    { params },
  );

// Thu ngân thu một kỳ trả góp — Invoice tạo PAID ngay, gắn payment_schedule_id
// paymentMethod: 0=OFFLINE 1=VNPAY
export const createInvoiceFromPaymentSchedule = (
  paymentScheduleId: string,
  paymentMethod: number,
) =>
  api.post<ApiResponse<InvoiceResponse>>(
    "/admin/cashier/invoices/from-payment-schedule",
    null,
    { params: { paymentScheduleId, paymentMethod } },
  );
