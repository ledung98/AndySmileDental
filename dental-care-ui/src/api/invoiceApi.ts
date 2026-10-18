import axiosInstance from "./axios";
import type { AxiosResponse } from "axios";

export interface InvoiceItemResponse {
  invoiceItemId: string;
  serviceId: string | null;
  serviceName: string | null;
  description: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
}

export interface InvoiceResponse {
  invoiceId: string;
  bookingId: string;
  bookingCode: string;
  // Thông tin bệnh nhân — phục vụ trang Thu ngân hiển thị tên/mã/SĐT (khớp InvoiceResponse.java)
  patientName: string;
  patientCode: string;
  patientPhone: string | null;
  deposit: boolean;
  // 0=DRAFT 1=PENDING 2=PAID 3=CANCELLED
  status: number;
  // 0=OFFLINE 1=VNPAY
  paymentMethod: number | null;
  totalAmount: number;
  discountAmount: number;
  finalAmount: number;
  note: string | null;
  paidAt: string | null;
  createdAt: string;
  items: InvoiceItemResponse[];
  // Có giá trị nếu invoice này thu 1 kỳ BRACES (paymentSchedule) hoặc 1 giai đoạn IMPLANT (treatmentSession) cụ thể
  paymentScheduleId: string | null;
  treatmentSessionId: string | null;
}

export interface AddInvoiceItemRequest {
  serviceId?: string;
  description: string;
  unitPrice: number;
  quantity: number;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

// Bác sĩ xem invoice chính của booking
export const getDoctorInvoice = (bookingId: string): Promise<AxiosResponse<ApiResponse<InvoiceResponse>>> =>
  axiosInstance.get(`/doctor/invoices/booking/${bookingId}`);

// Bác sĩ tạo invoice DRAFT
export const createDraftInvoice = (bookingId: string): Promise<AxiosResponse<ApiResponse<InvoiceResponse>>> =>
  axiosInstance.post(`/doctor/invoices/booking/${bookingId}/draft`);

// Bác sĩ thêm dịch vụ vào DRAFT
export const addInvoiceItem = (invoiceId: string, data: AddInvoiceItemRequest): Promise<AxiosResponse<ApiResponse<InvoiceResponse>>> =>
  axiosInstance.post(`/doctor/invoices/${invoiceId}/items`, data);

// Bác sĩ xoá dịch vụ khỏi DRAFT
export const removeInvoiceItem = (invoiceId: string, itemId: string): Promise<AxiosResponse<ApiResponse<InvoiceResponse>>> =>
  axiosInstance.delete(`/doctor/invoices/${invoiceId}/items/${itemId}`);

// Bác sĩ chốt hóa đơn DRAFT → PENDING, booking chuyển WAITING_PAYMENT
export const confirmInvoice = (invoiceId: string): Promise<AxiosResponse<ApiResponse<InvoiceResponse>>> =>
  axiosInstance.patch(`/doctor/invoices/${invoiceId}/confirm`);

// LƯU Ý: Bác sĩ KHÔNG còn quyền xác nhận thu tiền (markPaid).
// Hành động này chỉ thuộc về Admin (vai trò thu ngân tạm thời) tại trang Thu ngân.
// Không còn khái niệm invoice cọc (đã bỏ theo BUSINESS_RULES mục 24) — đã xoá getPatientDepositInvoice, confirmDepositInvoice.

// Bác sĩ xuất phiếu khám (PDF) sau khi invoice đã chốt — chỉ xuất file, không đổi trạng thái
export const exportMedicalRecordPdf = (bookingId: string): Promise<AxiosResponse<Blob>> =>
  axiosInstance.get(`/doctor/invoices/booking/${bookingId}/export/medical-record`, {
    responseType: "blob",
  });

// Bác sĩ xuất hóa đơn tạm tính (PDF) sau khi invoice đã chốt — chỉ xuất file, không đổi trạng thái
export const exportInvoicePdf = (invoiceId: string): Promise<AxiosResponse<Blob>> =>
  axiosInstance.get(`/doctor/invoices/${invoiceId}/export/invoice`, {
    responseType: "blob",
  });

// Bệnh nhân xem hóa đơn của booking đã hoàn thành — chỉ đọc
export const getPatientInvoice = (bookingId: string): Promise<AxiosResponse<ApiResponse<InvoiceResponse>>> =>
  axiosInstance.get(`/patient/invoices/booking/${bookingId}`);

// Admin/thu ngân xuất PDF hóa đơn — không kiểm tra ownership bác sĩ
export const exportInvoicePdfForAdmin = (invoiceId: string): Promise<AxiosResponse<Blob>> =>
  axiosInstance.get(`/admin/cashier/invoices/${invoiceId}/export`, {
    responseType: "blob",
  });

// Sinh URL VietQR động phía FE — không cần gọi BE
// Thông tin tài khoản thật của phòng khám (Andy xác nhận 2026-06-21): Vietcombank, STK 1033806042
export const buildVietQRUrl = (amount: number, bookingCode: string): string => {
  const bankId = "970436";       // Vietcombank (mã BIN VietQR, đã tra cứu xác minh)
  const accountNo = "1033806042"; // Số tài khoản phòng khám
  const accountName = "NHA-KHOA-ANDY-SMILE-DENTAL"; // Tên hiển thị trên QR, viết liền không dấu
  return `https://api.vietqr.io/image/${bankId}-${accountNo}-${accountName}.jpg?amount=${amount}&addInfo=DENTAL_${bookingCode}`;
};
