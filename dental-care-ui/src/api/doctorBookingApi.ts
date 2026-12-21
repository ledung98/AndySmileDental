import axiosInstance from "./axios";
import type { AxiosResponse } from "axios";
import type { InvoiceCollectionFlow } from "./invoiceApi";

// ypes 

export interface BookingTaskResponse {
  bookingId: string;
  bookingCode: string;
  bookingStatus: number;
  bookingType: number;
  paymentStatus: number;
  paymentMethod: number | null;
  collectionFlow: InvoiceCollectionFlow | null;
  clinicalCompletedAt: string | null;
  scheduledDate: string;
  startTime: string;
  endTime: string;
  serviceName: string;
  roomName: string | null;
  patientId: string;
  patientCode: string;
  patientName: string;
  patientPhone: string | null;
  allergyNote: string | null;
  doctorName?: string | null;
  bookedAt: string;
  checkedInAt: string | null;
  queueNumber: number | null;
}

export interface BookingDetailResponse {
  bookingId: string;
  bookingCode: string;
  bookingStatus: number;
  bookingType: number;
  paymentStatus: number;
  paymentMethod: number | null;
  note: string | null;
  cancelReason: string | null;
  bookedAt: string;
  checkedInAt: string | null;
  inProgressAt: string | null;
  completedAt: string | null;
  clinicalCompletedAt: string | null;
  cancelledAt: string | null;
  doctorScheduleId: string;
  scheduledDate: string;
  startTime: string;
  endTime: string;
  serviceName: string;
  // serviceType: 0=SINGLE 1=BRACES 2=IMPLANT 3=CONSULTATION
  serviceType: number | null;
  roomName: string | null;
  doctorId: string;
  doctorName: string;
  patientProfileId: string;
  patientId: string;
  patientCode: string;
  patientName: string;
  patientPhone: string | null;
  allergyNote: string | null;
  medicalHistory: string | null;
  dateOfBirth?: string | null;
  patientGender?: number | null;
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface TaskListParams {
  date?: string;
  status?: number | "";
  keyword?: string;
  page?: number;
  size?: number;
}

// API functions

// Lấy danh sách task list bệnh nhân của bác sĩ theo ngày, lọc theo status và keyword
export const getDoctorTaskList = (
  params: TaskListParams
): Promise<AxiosResponse<ApiResponse<PageResponse<BookingTaskResponse>>>> => {
  const cleanedParams: Record<string, unknown> = {};
  if (params.date) cleanedParams.date = params.date;
  if (params.status !== "" && params.status !== undefined)
    cleanedParams.status = params.status;
  if (params.keyword?.trim()) cleanedParams.keyword = params.keyword.trim();
  cleanedParams.page = params.page ?? 0;
  cleanedParams.size = params.size ?? 20;
  return axiosInstance.get("/doctor/bookings/tasks", { params: cleanedParams });
};

// Bác sĩ tiếp nhận bệnh nhân: CHECKED_IN chuyển sang IN_PROGRESS
// Tiếp nhận người không đứng đầu hàng chờ thì BE yêu cầu reason (BR-16)
export const acceptBooking = (
  bookingId: string,
  idempotencyKey: string,
  reason?: string,
): Promise<AxiosResponse<ApiResponse<BookingDetailResponse>>> =>
  axiosInstance.post(`/doctor/bookings/${bookingId}/accept`, reason ? { reason } : undefined, {
    headers: { "Idempotency-Key": idempotencyKey },
  });

// BE báo thiếu lý do khi tiếp nhận sai thứ tự hàng chờ
export const isOutOfOrderReasonRequired = (message: string) => message.includes("sai thứ tự");

export type NoChargeReason =
  | "CONSULTATION_ONLY"
  | "NO_TREATMENT_NEEDED"
  | "FOLLOW_UP_ONLY"
  | "PATIENT_DECLINED"
  | "INCLUDED_IN_PLAN"
  | "OTHER";

// Hoàn tất ca không thu sau khi hồ sơ chuyên môn đã đạt điều kiện tối thiểu.
export const completeWithoutCharge = (
  bookingId: string,
  data: { reason: NoChargeReason; note?: string },
  idempotencyKey: string,
): Promise<AxiosResponse<ApiResponse<Record<string, unknown>>>> =>
  axiosInstance.post(`/doctor/bookings/${bookingId}/complete-without-charge`, data, {
    headers: { "Idempotency-Key": idempotencyKey },
  });

// Bác sĩ kết thúc phần chuyên môn của ca có Invoice.
export const completeVisit = (
  bookingId: string,
  idempotencyKey: string,
): Promise<AxiosResponse<ApiResponse<BookingDetailResponse>>> =>
  axiosInstance.post(`/doctor/bookings/${bookingId}/complete-visit`, undefined, {
    headers: { "Idempotency-Key": idempotencyKey },
  });

  // Lấy chi tiết lịch khám của bệnh nhân theo bookingId
  export const getBookingDetail = (
  bookingId: string
): Promise<AxiosResponse<ApiResponse<BookingDetailResponse>>> =>
  axiosInstance.get(`/doctor/bookings/${bookingId}`);
