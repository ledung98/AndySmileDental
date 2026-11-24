import api from "./axios";
import type { ApiResponse } from "../types/common";

export type VnPayStatus = "PENDING" | "SUCCESS" | "FAILED" | "CANCELLED" | "EXPIRED";

export interface PaymentStartResponse {
  paymentTransactionId: string;
  requestReference: string;
  paymentUrl: string;
}

export interface PaymentStatusResponse {
  paymentTransactionId: string;
  invoiceId: string;
  requestReference: string;
  amount: number;
  status: VnPayStatus;
  invoiceStatus: number;
}

// Bệnh nhân chỉ tạo giao dịch cho hóa đơn thuộc hồ sơ của mình.
export const startPatientVnPay = (invoiceId: string) =>
  api.post<ApiResponse<PaymentStartResponse>>(`/patient/payments/vnpay/invoices/${invoiceId}`);

// Thu ngân tạo link thanh toán cho hóa đơn đã chọn tại quầy.
export const startCashierVnPay = (invoiceId: string) =>
  api.post<ApiResponse<PaymentStartResponse>>(`/admin/cashier/payments/vnpay/invoices/${invoiceId}`);

// Đọc trạng thái do BE xác nhận, không tin dữ liệu Return URL.
export const getVnPayStatus = (reference: string, cashier: boolean) =>
  api.get<ApiResponse<PaymentStatusResponse>>(
    `${cashier ? "/admin/cashier" : "/patient"}/payments/vnpay/${encodeURIComponent(reference)}`,
  );

// Thu ngân chủ động đối soát với VNPay khi IPN chưa cập nhật hóa đơn.
export const reconcileCashierVnPay = (reference: string) =>
  api.post<ApiResponse<PaymentStatusResponse>>(
    `/admin/cashier/payments/vnpay/${encodeURIComponent(reference)}/reconcile`,
  );
