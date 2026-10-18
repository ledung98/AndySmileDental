import api from './axios';
import type { PageResponse, ApiResponse } from '../types/common';

export interface StaffResponse {
  staffId: string;
  staffType: number;
  staffTypeName: string;
  departmentId: number | null;
  departmentName: string | null;
  fullName: string;
  phoneNumber: string;
  email: string | null;
  identityNumber: string | null;
  gender: number;
  genderName: string;
  degree: number | null;
  degreeName: string | null;
  dateOfBirth: string | null;
  hireDate: string | null;
  avatarUrl: string | null;
  coverImageUrl: string | null;
  bio: string | null;
  specialization: string | null;
  experienceYears: number | null;
  headOfDepartment: boolean;
  active: boolean;
  deleted: boolean;
  createdAt: string | null;
  updatedAt: string | null;
  accountId: string | null;
  accountLocked: boolean;
}

export interface CreateStaffRequest {
  staffType: number;
  departmentId?: number;
  fullName: string;
  phoneNumber: string;
  email?: string;
  gender: number;
  degree?: number;
  dateOfBirth?: string;
  hireDate?: string;
  specialization?: string;
  experienceYears?: number;
  identityNumber?: string;
  bio?: string;
}

export interface UpdateStaffRequest {
  departmentId?: number;
  fullName: string;
  phoneNumber: string;
  email?: string;
  gender: number;
  degree?: number;
  dateOfBirth?: string;
  hireDate?: string;
  specialization?: string;
  experienceYears?: number;
  identityNumber?: string;
  bio?: string;
}

export interface StaffListParams {
  fullName?: string;
  staffType?: number;
  departmentId?: number;
  isActive?: boolean;
  page?: number;
  size?: number;
}

// Lấy danh sách staff có filter và phân trang
export const getStaffs = (params: StaffListParams) =>
  api.get<ApiResponse<PageResponse<StaffResponse>>>('/admin/staffs', { params });

// Lấy chi tiết 1 staff
export const getStaffById = (staffId: string) =>
  api.get<ApiResponse<StaffResponse>>(`/admin/staffs/${staffId}`);

// Tạo staff mới
export const createStaff = (data: CreateStaffRequest) =>
  api.post<ApiResponse<StaffResponse>>('/admin/staffs', data);

// Cập nhật thông tin staff
export const updateStaff = (staffId: string, data: UpdateStaffRequest) =>
  api.put<ApiResponse<StaffResponse>>(`/admin/staffs/${staffId}`, data);

// Xoá mềm staff
export const deleteStaff = (staffId: string) =>
  api.delete<ApiResponse<void>>(`/admin/staffs/${staffId}`);

// Kích hoạt / vô hiệu hoá staff
export const toggleActiveStaff = (staffId: string) =>
  api.patch<ApiResponse<StaffResponse>>(`/admin/staffs/${staffId}/toggle-active`);

// Khoá / mở khoá account của staff
export const toggleLockStaff = (staffId: string) =>
  api.patch<ApiResponse<StaffResponse>>(`/admin/staffs/${staffId}/toggle-lock`);

// Upload avatar hộ cho staff (Admin) — gửi multipart/form-data, override Content-Type mặc định json của axios instance
export const uploadStaffAvatar = (staffId: string, file: File) => {
  const formData = new FormData();
  formData.append('file', file);
  return api.post<ApiResponse<StaffResponse>>(`/admin/staffs/${staffId}/avatar`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

