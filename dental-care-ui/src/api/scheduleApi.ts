import axiosInstance from './axios';
import type { PageResponse } from '../types/common';
import type { DoctorScheduleResponse } from '../types/schedule';

export type { DoctorScheduleResponse };

export interface RejectScheduleRequest {
  rejectReason: string;
}

export interface BulkApproveResultResponse {
  successCount: number;
  failCount: number;
  failedItems: { doctorScheduleId: string; reason: string }[];
}

export interface CreateDoctorScheduleRequest {
  serviceId: number;
  roomId?: number | null;
  workDate: string;
  startTime: string;
  endTime: string;
  maxSlots: number;
}

// DTO tạo lịch hàng loạt nhiều ngày nhiều slot
export interface SlotInput {
  startTime: string;
  endTime: string;
  maxSlots: number;
}

export interface CreateBatchScheduleRequest {
  serviceId: number;
  roomId?: number | null;
  workDates: string[];
  slots: SlotInput[];
}

export interface SkippedSlot {
  workDate: string;
  startTime: string;
  endTime: string;
  reason: string;
}

export interface BatchScheduleResult {
  created: DoctorScheduleResponse[];
  skipped: SkippedSlot[];
}

export interface UpdateDoctorScheduleRequest {
  serviceId?: number;
  roomId?: number | null;
  workDate?: string;
  startTime?: string;
  endTime?: string;
  maxSlots?: number;
}

// API DÀNH CHO ADMIN

export const getPendingSchedules = async (
  page = 0,
  size = 10,
  workDate?: string,
  departmentId?: number,
  expiredOnly?: boolean,
): Promise<PageResponse<DoctorScheduleResponse>> => {
  const res = await axiosInstance.get('/admin/schedules/pending', {
    params: { page, size, workDate, departmentId, expiredOnly },
  });
  return res.data.data;
};

export const approveSchedule = async (scheduleId: string): Promise<DoctorScheduleResponse> => {
  const res = await axiosInstance.patch(`/admin/schedules/${scheduleId}/approve`);
  return res.data.data;
};

export const bulkApproveSchedules = async (doctorScheduleIds: string[]): Promise<BulkApproveResultResponse> => {
  const res = await axiosInstance.patch('/admin/schedules/bulk-approve', { doctorScheduleIds });
  return res.data.data;
};

export const bulkRejectSchedules = async (doctorScheduleIds: string[], rejectReason: string): Promise<BulkApproveResultResponse> => {
  const res = await axiosInstance.patch('/admin/schedules/bulk-reject', { doctorScheduleIds, rejectReason });
  return res.data.data;
};

export const rejectSchedule = async (scheduleId: string, payload: RejectScheduleRequest): Promise<DoctorScheduleResponse> => {
  const res = await axiosInstance.patch(`/admin/schedules/${scheduleId}/reject`, payload);
  return res.data.data;
};

// API DÀNH CHO DOCTOR

export const getMySchedules = async (year: number, month: number): Promise<DoctorScheduleResponse[]> => {
  const res = await axiosInstance.get('/doctor/schedules/my', {
    params: { year, month }
  });
  return res.data.data;
};

export const createDoctorSchedule = async (payload: CreateDoctorScheduleRequest): Promise<DoctorScheduleResponse> => {
  const res = await axiosInstance.post('/doctor/schedules', payload);
  return res.data.data;
};

export const updateDoctorSchedule = async (scheduleId: string, payload: UpdateDoctorScheduleRequest): Promise<DoctorScheduleResponse> => {
  const res = await axiosInstance.put(`/doctor/schedules/${scheduleId}`, payload);
  return res.data.data;
};

export const deleteDoctorSchedule = async (scheduleId: string): Promise<void> => {
  await axiosInstance.delete(`/doctor/schedules/${scheduleId}`);
};

// Tạo lịch hàng loạt nhiều ngày nhiều slot 30 phút
export const createBatchSchedule = async (payload: CreateBatchScheduleRequest): Promise<BatchScheduleResult> => {
  const res = await axiosInstance.post('/doctor/schedules/batch', payload);
  return res.data.data;
};

export const lockDoctorSchedule = async (scheduleId: string): Promise<DoctorScheduleResponse> => {
  const res = await axiosInstance.patch(`/doctor/schedules/${scheduleId}/lock`);
  return res.data.data;
};

// Admin xem lịch làm việc của 1 bác sĩ theo ngày — dùng trong trang chi tiết bác sĩ
export const getAdminDoctorSchedules = async (params: {
  staffId?: string;
  workDate?: string;
  page?: number;
  size?: number;
}): Promise<PageResponse<DoctorScheduleResponse>> => {
  const res = await axiosInstance.get('/admin/schedules', { params });
  return res.data.data;
};

// Lấy lịch làm việc của bác sĩ theo khoảng ngày — dùng cho calendar tuần/tháng
export const getAdminDoctorSchedulesByRange = async (
  staffId: string,
  fromDate: string,
  toDate: string
): Promise<DoctorScheduleResponse[]> => {
  const res = await axiosInstance.get(`/admin/schedules/doctor/${staffId}`, {
    params: { fromDate, toDate },
  });
  return res.data.data;
};

// Thống kê tổng quan bác sĩ trong khoảng ngày — dùng cho tab Tổng quan
export interface DoctorWeeklyStats {
  fromDate: string;
  toDate: string;
  totalWorkHours: number;
  totalSchedules: number;
  workDays: number;
  totalBookings: number;
  bookingPending: number;
  bookingConfirmed: number;
  bookingDone: number;
  bookingCancelled: number;
  bookingNoShow: number;
  bookingWaitingPayment: number;
}

export const getAdminDoctorWeeklyStats = async (
  staffId: string,
  fromDate: string,
  toDate: string
): Promise<DoctorWeeklyStats> => {
  const res = await axiosInstance.get(`/admin/schedules/doctor/${staffId}/stats`, {
    params: { fromDate, toDate },
  });
  return res.data.data;
};

// Lấy chi tiết một slot kèm booking bên trong — dùng khi Admin click vào slot mở drawer
export interface BookingInSlot {
  bookingId: string;
  bookingCode: string;
  patientName: string;
  patientPhone: string;
  bookingStatus: number;
  bookingStatusLabel: string;
  bookingType: number;
  bookingTypeLabel: string;
}

export interface ScheduleWithBookings extends DoctorScheduleResponse {
  statusLabel: string;
  confirmStatusLabel: string;
  bookings: BookingInSlot[];
  totalBookings: number;
  confirmedCount: number;
  cancelledCount: number;
  doneCount: number;
}

export const getAdminScheduleWithBookings = async (
  scheduleId: string
): Promise<ScheduleWithBookings> => {
  const res = await axiosInstance.get(`/admin/schedules/${scheduleId}/with-bookings`);
  return res.data.data;
};