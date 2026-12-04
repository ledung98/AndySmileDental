import api from "./axios";
import type { ApiResponse } from "../types/common";

export interface PrescriptionItemRequest {
  medicineName: string;
  dosage: string;
  morning: boolean;
  noon: boolean;
  afternoon: boolean;
  evening: boolean;
  days: number | null;
  quantity: string;
  note: string;
}

export interface PrescriptionRequest {
  updatedAt: string | null;
  advice: string;
  items: PrescriptionItemRequest[];
}

export interface PrescriptionItemResponse extends PrescriptionItemRequest {
  prescriptionItemId: string;
  sortOrder: number;
}

export interface PrescriptionResponse {
  prescriptionId: string;
  bookingId: string;
  bookingCode: string;
  diagnosis: string;
  advice: string | null;
  createdAt: string;
  updatedAt: string;
  items: PrescriptionItemResponse[];
}

export interface RecentPrescriptionResponse {
  prescribedAt: string;
  serviceName: string;
  diagnosis: string;
  advice: string | null;
  items: PrescriptionItemResponse[];
}

// Bác sĩ đọc đơn của ca hiện tại, chưa kê thì data là null.
export const getDoctorPrescription = (bookingId: string) =>
  api.get<ApiResponse<PrescriptionResponse | null>>(`/doctor/bookings/${bookingId}/prescription`);

// Gửi toàn bộ đơn và token đang hiển thị để tránh ghi đè từ tab khác.
export const saveDoctorPrescription = (bookingId: string, data: PrescriptionRequest) =>
  api.put<ApiResponse<PrescriptionResponse>>(`/doctor/bookings/${bookingId}/prescription`, data);

// Chỉ xóa đơn khi token đang hiển thị vẫn là bản mới nhất.
export const deleteDoctorPrescription = (bookingId: string, updatedAt: string) =>
  api.delete<ApiResponse<null>>(`/doctor/bookings/${bookingId}/prescription`, { params: { updatedAt } });

// Gợi ý tên thuốc từ các đơn từng kê.
export const getPrescriptionMedicineNames = (q: string) =>
  api.get<ApiResponse<string[]>>("/doctor/prescriptions/medicine-names", { params: { q } });

// Năm đơn gần nhất của bác sĩ, chỉ dùng để chép vào form.
export const getRecentPrescriptions = () =>
  api.get<ApiResponse<RecentPrescriptionResponse[]>>("/doctor/prescriptions/recent");

// Lễ tân kiểm tra đơn khi mở panel thu tiền.
export const getReceptionistPrescription = (bookingId: string) =>
  api.get<ApiResponse<PrescriptionResponse | null>>(`/receptionist/bookings/${bookingId}/prescription`);

// Lễ tân lấy PDF để in cho bệnh nhân.
export const getReceptionistPrescriptionPdf = (bookingId: string) =>
  api.get<Blob>(`/receptionist/bookings/${bookingId}/prescription/pdf`, { responseType: "blob" });

// Bệnh nhân đọc đơn của lần khám thuộc hồ sơ mình.
export const getPatientPrescription = (bookingId: string) =>
  api.get<ApiResponse<PrescriptionResponse | null>>(`/patient/bookings/${bookingId}/prescription`);

// Bệnh nhân tải bản PDF của đơn đã kê.
export const getPatientPrescriptionPdf = (bookingId: string) =>
  api.get<Blob>(`/patient/bookings/${bookingId}/prescription/pdf`, { responseType: "blob" });
