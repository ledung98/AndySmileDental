import axiosInstance from "./axios";
import type { AxiosResponse } from "axios";
import type { InvoiceCollectionFlow } from "./invoiceApi";

// Phiếu chỉ định dịch vụ nội bộ — bác sĩ tạo, thu ngân đọc và lập hóa đơn chính thức
// 0=DRAFT 1=SENT 2=COMPLETED 3=CANCELLED

export interface ServiceOrderItemResponse {
  serviceOrderItemId: string;
  serviceId: string | null;
  serviceName: string | null;
  description: string;
  estimatedPrice: number;
  quantity: number;
  subtotal: number;
}

export interface ServiceOrderResponse {
  serviceOrderId: string;
  bookingId: string;
  bookingCode: string;
  // Thông tin bệnh nhân — phục vụ thu ngân nhìn vào biết của ai
  patientName: string | null;
  patientPhone: string | null;
  // Thông tin bác sĩ tạo phiếu
  doctorName: string;
  // 0=DRAFT 1=SENT 2=COMPLETED 3=CANCELLED
  status: number;
  collectionFlow: InvoiceCollectionFlow | null;
  note: string | null;
  // Tổng tạm tính từ tất cả item (estimatedPrice * quantity)
  estimatedTotal: number;
  createdAt: string;
  updatedAt: string;
  items: ServiceOrderItemResponse[];
}

export interface AddServiceOrderItemRequest {
  serviceId?: string;
  description: string;
  estimatedPrice: number;
  quantity: number;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

// Bác sĩ tạo phiếu chỉ định mới (DRAFT) cho booking đang IN_PROGRESS
export const createServiceOrder = (bookingId: string, note?: string): Promise<AxiosResponse<ApiResponse<ServiceOrderResponse>>> =>
  axiosInstance.post("/doctor/service-orders", { bookingId, note });

// Bác sĩ thêm dịch vụ vào phiếu chỉ định DRAFT
export const addServiceOrderItem = (
  serviceOrderId: string,
  data: AddServiceOrderItemRequest,
): Promise<AxiosResponse<ApiResponse<ServiceOrderResponse>>> =>
  axiosInstance.post(`/doctor/service-orders/${serviceOrderId}/items`, data);

// Bác sĩ xoá dịch vụ khỏi phiếu chỉ định DRAFT
export const removeServiceOrderItem = (
  serviceOrderId: string,
  itemId: string,
): Promise<AxiosResponse<ApiResponse<ServiceOrderResponse>>> =>
  axiosInstance.delete(`/doctor/service-orders/${serviceOrderId}/items/${itemId}`);

// Bác sĩ gửi phiếu chỉ định sang quầy: DRAFT sang SENT, Booking sang WAITING_PAYMENT.
export const sendServiceOrder = (
  serviceOrderId: string,
  collectionFlow: Exclude<InvoiceCollectionFlow, "SCHEDULE_ONLY">,
): Promise<AxiosResponse<ApiResponse<ServiceOrderResponse>>> =>
  axiosInstance.post(`/doctor/service-orders/${serviceOrderId}/send`, { collectionFlow });

// Bác sĩ huỷ phiếu chỉ định: → CANCELLED
export const cancelServiceOrder = (serviceOrderId: string): Promise<AxiosResponse<ApiResponse<ServiceOrderResponse>>> =>
  axiosInstance.post(`/doctor/service-orders/${serviceOrderId}/cancel`);

// Bác sĩ lấy phiếu chỉ định hiện tại của một booking (nếu có)
export const getServiceOrderByBooking = (bookingId: string): Promise<AxiosResponse<ApiResponse<ServiceOrderResponse | null>>> =>
  axiosInstance.get(`/doctor/service-orders/booking/${bookingId}`);
