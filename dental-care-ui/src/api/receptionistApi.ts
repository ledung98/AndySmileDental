import api from "./axios";
import type { ApiResponse, PageResponse } from "../types/common";
import type { BookingTaskResponse, BookingDetailResponse } from "./doctorBookingApi";
import type { StaffResponse } from "./staffApi";

// ── Types cho luồng walk-in ──

export interface WalkInPatientSearchResult {
  patientId: string;
  patientCode: string;
  fullName: string;
  phoneNumber: string | null;
  gender: number;
  dateOfBirth: string;
  allergyNote: string | null;
  patientProfileId: string;
  hasAccount: boolean;
}

export interface WalkInAvailableSlotResponse {
  doctorScheduleId: string;
  doctorStaffId: string;
  doctorName: string;
  doctorAvatarUrl: string | null;
  departmentName: string | null;
  workDate: string;
  startTime: string;
  endTime: string;
  remainingSlots: number;
  roomName: string | null;
  serviceName: string;
  serviceId: number;
  confirmStatus: number;
}

export interface WalkInPatientRequest {
  fullName: string;
  phoneNumber?: string;
  gender: number;
  dateOfBirth: string;
  allergyNote?: string;
  medicalHistory?: string;
}

export interface WalkInBookingRequest {
  patientProfileId: string;
  doctorScheduleId: string;
  note?: string;
}

// Lấy hồ sơ cá nhân lễ tân đang đăng nhập (dùng hiển thị tên trong sidebar)
export const getMyReceptionistProfile = () =>
  api.get<ApiResponse<StaffResponse>>("/receptionist/profile");

// Lấy danh sách booking theo ngày cho lễ tân, lọc keyword và status.
export const getTodayBookings = (params?: {
  date?: string;
  keyword?: string;
  status?: number | "";
  page?: number;
  size?: number;
}) =>
  api.get<ApiResponse<PageResponse<BookingTaskResponse>>>(
    "/receptionist/bookings/today",
    { params },
  );

// Check-in bệnh nhân: chuyển booking CONFIRMED (1) sang CHECKED_IN (2).
export const checkIn = (bookingId: string, idempotencyKey: string) =>
  api.post<ApiResponse<BookingDetailResponse>>(
    `/receptionist/bookings/${bookingId}/check-in`,
    undefined,
    { headers: { "Idempotency-Key": idempotencyKey } },
  );

export interface RescheduleBoardSlot {
  doctorScheduleId: string;
  doctorStaffId: string;
  doctorName: string;
  startTime: string;
  endTime: string;
  serviceName: string;
  booked: number;
  maxSlots: number;
  state: "PAST" | "ONGOING" | "LOCKED" | "FULL" | "AVAILABLE";
  selectable: boolean;
  extendable?: boolean;
}

export interface RescheduleBoardResponse {
  booking: {
    bookingId: string;
    patientName: string;
    serviceId: number;
    serviceName: string;
    doctorStaffId: string;
    doctorName: string;
    currentScheduleId: string;
    startTime: string;
    endTime: string;
    lateMinutes: number;
  };
  suggestion: RescheduleBoardSlot | null;
  currentDoctorSlots: RescheduleBoardSlot[];
  otherDoctors: { doctorStaffId: string; doctorName: string; slots: RescheduleBoardSlot[] }[];
}

export interface LateRescheduleRequest {
  targetScheduleId: string;
  patientConsent: boolean;
  reason: string;
  extraSlot: boolean;
  doctorAgreed: boolean;
}

// Đọc lịch dời cho booking trễ theo điều kiện do Backend kiểm tra.
export const getRescheduleBoard = (bookingId: string) =>
  api.get<ApiResponse<RescheduleBoardResponse>>(
    `/receptionist/bookings/${bookingId}/reschedule-board`,
  );

// Dời lịch và xác nhận đến trong cùng lệnh, giữ key cho lần thử lại cùng payload.
export const lateReschedule = (bookingId: string, data: LateRescheduleRequest, idempotencyKey: string) =>
  api.post<ApiResponse<BookingDetailResponse>>(
    `/receptionist/bookings/${bookingId}/late-reschedule`,
    data,
    { headers: { "Idempotency-Key": idempotencyKey } },
  );

// ── Walk-in APIs ──

// Tìm bệnh nhân theo tên, SĐT hoặc mã bệnh nhân
export const searchWalkInPatients = (keyword: string) =>
  api.get<ApiResponse<WalkInPatientSearchResult[]>>("/receptionist/patients/search", {
    params: { keyword },
  });

// Tạo mới bệnh nhân walk-in chưa có trong hệ thống
export const createWalkInPatient = (data: WalkInPatientRequest) =>
  api.post<ApiResponse<WalkInPatientSearchResult>>("/receptionist/patients", data);

// Lấy danh sách slot khả dụng trong ngày cho walk-in
export const getWalkInAvailableSlots = (params: {
  workDate?: string;
  serviceId?: number;
}) =>
  api.get<ApiResponse<WalkInAvailableSlotResponse[]>>("/receptionist/slots", { params });

// Tạo booking walk-in, set thẳng CHECKED_IN(2)
export const createWalkInBooking = (data: WalkInBookingRequest, idempotencyKey: string) =>
  api.post<ApiResponse<{ bookingId: string; bookingCode: string; patientName: string; doctorName: string; workDate: string; startTime: string }>>(
    "/receptionist/bookings",
    data,
    { headers: { "Idempotency-Key": idempotencyKey } },
  );

// ── Emergency reschedule APIs ──

export interface EmergencySlotResponse {
  doctorScheduleId: string;
  doctorStaffId: string;
  doctorName: string;
  workDate: string;
  startTime: string;
  endTime: string;
  remainingSlots: number;
  roomName: string | null;
  serviceName: string | null;
}

export interface EmergencyRescheduleRequest {
  newDoctorScheduleId: string;
  reason: string;
}

// Lấy danh sách slot còn chỗ cùng ngày cùng bác sĩ cho modal dời lịch khẩn cấp
export const getAvailableSlotsToday = (bookingId: string) =>
  api.get<ApiResponse<EmergencySlotResponse[]>>(
    `/receptionist/bookings/${bookingId}/available-slots-today`
  );

// Dời lịch khẩn cấp: chuyển booking sang slot mới cùng ngày cùng bác sĩ
export const emergencyReschedule = (bookingId: string, data: EmergencyRescheduleRequest) =>
  api.patch<ApiResponse<BookingDetailResponse>>(
    `/receptionist/bookings/${bookingId}/emergency-reschedule`,
    data
  );
