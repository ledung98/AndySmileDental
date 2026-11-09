import axiosInstance from "./axios";
import type { AxiosResponse } from "axios";

// ypes 

export interface BookingTaskResponse {
  bookingId: string;
  bookingCode: string;
  bookingStatus: number;
  bookingType: number;
  paymentStatus: number;
  paymentMethod: number | null;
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

// Tiếp nhận bệnh nhân: CONFIRMED/CHECKED_IN → IN_PROGRESS
export const acceptBooking = (
  bookingId: string
): Promise<AxiosResponse<ApiResponse<BookingDetailResponse>>> =>
  axiosInstance.patch(`/doctor/bookings/${bookingId}/accept`);

// Hoàn thành khám: IN_PROGRESS → DONE, force=true bỏ qua cảnh báo thiếu phiếu khám
export const completeBooking = (
  bookingId: string,
  force = false
): Promise<AxiosResponse<ApiResponse<Record<string, unknown>>>> =>
  axiosInstance.patch(`/doctor/bookings/${bookingId}/complete?force=${force}`);

  // Lấy chi tiết lịch khám của bệnh nhân theo bookingId
  export const getBookingDetail = (
  bookingId: string
): Promise<AxiosResponse<ApiResponse<BookingDetailResponse>>> =>
  axiosInstance.get(`/doctor/bookings/${bookingId}`);
