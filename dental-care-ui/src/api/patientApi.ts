import axiosInstance from './axios';

export interface PatientResponse {
  patientId: string;
  patientCode: string;
  fullName: string;
  phoneNumber: string | null;
  email: string | null;
  gender: number;
  dateOfBirth: string;
  bloodType: string | null;
  allergyNote: string | null;
  medicalHistory: string | null;
  identityNumber: string | null;
  accountId: string | null;
  accountLocked: boolean;
  accountActive: boolean;
  cancelCount: number;
  noshowCount: number;
  createdAt: string;
  deleted: boolean;
}

export interface BookingBrief {
  bookingId: string;
  bookingCode: string;
  bookingStatus: number;
  bookingStatusName: string;
  paymentStatus: number;
  workDate: string;
  startTime: string;
  endTime: string;
  doctorName: string | null;
  serviceName: string | null;
  patientName: string | null;
  bookedAt: string;
}

// Response chi tiết bệnh nhân — dùng cho trang /admin/patients/:patientId
export interface PatientDetailResponse {
  patientId: string;
  patientCode: string;
  fullName: string;
  phoneNumber: string | null;
  email: string | null;
  gender: number;
  dateOfBirth: string | null;
  bloodType: string | null;
  allergyNote: string | null;
  medicalHistory: string | null;
  identityNumber: string | null;
  createdAt: string;
  accountId: string | null;
  accountLocked: boolean;
  accountActive: boolean;
  noshowCount: number;
  consecutiveNoshowCount: number;
  noshowUnlockCount: number;
  cancelCount: number;
  recentBookings: BookingBrief[];
}

export interface MergePatientRequest {
  primaryPatientId: string;
  secondaryPatientId: string;
}

// Lấy danh sách patient có phân trang và tìm kiếm — admin
export const getPatients = (params: { keyword?: string; page?: number; size?: number }) =>
  axiosInstance.get('/admin/patients', { params });

// Lấy danh sách patient — lễ tân (endpoint riêng, không bị 403)
export const getPatientsReceptionist = (params: { keyword?: string; page?: number; size?: number }) =>
  axiosInstance.get('/receptionist/patient-management', { params });

// Lấy chi tiết một patient
export const getPatientById = (patientId: string) =>
  axiosInstance.get(`/admin/patients/${patientId}`); // <-- Đã xóa /api

// Khoá tài khoản patient
export const lockPatient = (patientId: string) =>
  axiosInstance.patch(`/admin/patients/${patientId}/lock`);

// Mở khoá tài khoản patient
export const unlockPatient = (patientId: string) =>
  axiosInstance.patch(`/admin/patients/${patientId}/unlock`);

// Khoá tài khoản patient — lễ tân
export const lockPatientReceptionist = (patientId: string) =>
  axiosInstance.patch(`/receptionist/patient-management/${patientId}/lock`);

// Mở khoá tài khoản patient — lễ tân
export const unlockPatientReceptionist = (patientId: string) =>
  axiosInstance.patch(`/receptionist/patient-management/${patientId}/unlock`);

// Merge hồ sơ bệnh nhân
export const mergePatients = (data: MergePatientRequest) =>
  axiosInstance.post('/admin/patients/merge', data); // <-- Đã xóa /api

// Giải phóng SĐT khỏi patient
export const releasePhone = (patientId: string) =>
  axiosInstance.patch(`/admin/patients/${patientId}/release-phone`);

// Lấy chi tiết đầy đủ bệnh nhân kèm 10 booking gần nhất — admin
export const getPatientDetail = (patientId: string) =>
  axiosInstance.get<{ data: PatientDetailResponse }>(`/admin/patients/${patientId}/detail`);

// Lấy chi tiết bệnh nhân — lễ tân (chỉ đọc)
export const getPatientDetailReceptionist = (patientId: string) =>
  axiosInstance.get<{ data: PatientDetailResponse }>(`/receptionist/patient-management/${patientId}/detail`);

// Type booking cho admin booking list (khớp BookingResponse BE)
export interface AdminBookingItem {
  bookingId: string;
  bookingCode: string;
  patientId: string;
  patientName: string;
  patientPhone: string | null;
  doctorName: string | null;
  serviceName: string | null;
  workDate: string | null;
  startTime: string | null;
  endTime: string | null;
  bookingType: number;
  bookingTypeLabel: string;
  bookingStatus: number;
  bookingStatusLabel: string;
  paymentStatus: number;
  paymentStatusLabel: string;
  note: string | null;
  cancelReason: string | null;
  cancelledByName: string | null;
  bookedAt: string;
  checkedInAt: string | null;
  inProgressAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
}

export interface AdminBookingPageResponse {
  content: AdminBookingItem[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

// Lấy danh sách booking của một bệnh nhân (admin) với filter đầy đủ
export const getPatientBookings = (
  patientId: string,
  params?: { status?: number; fromDate?: string; toDate?: string; page?: number; size?: number }
) =>
  axiosInstance.get<{ data: AdminBookingPageResponse }>(`/admin/bookings/patient/${patientId}`, { params });

// Lấy chi tiết một booking — lễ tân
export const getBookingByIdReceptionist = (bookingId: string) =>
  axiosInstance.get<{ data: AdminBookingItem }>(`/receptionist/patient-management/bookings/${bookingId}`);

// Lấy danh sách booking của một bệnh nhân — lễ tân (endpoint riêng, không bị 403)
export const getPatientBookingsReceptionist = (
  patientId: string,
  params?: { status?: number; fromDate?: string; toDate?: string; page?: number; size?: number }
) =>
  axiosInstance.get<{ data: AdminBookingPageResponse }>(`/receptionist/patient-management/${patientId}/bookings`, { params });