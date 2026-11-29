import api from './axios'
import type { ApiResponse } from '../types/common'


// serviceType: 0=SINGLE 1=BRACES 2=IMPLANT 3=CONSULTATION
export interface RecordEntryResponse {
  recordEntryId: string
  entryOrder: number
  visitDate: string
  chiefComplaint: string | null
  examinationNote: string | null
  treatmentNote: string | null
  usedMaterials: string | null
  reExaminationDate: string | null
  createdAt: string
  updatedAt: string
  // SINGLE
  procedureCode: string | null
  procedureDetail: string | null
  // BRACES
  bracketType: string | null
  archWireSize: string | null
  adjustmentNote: string | null
  overjetMm: number | null
  overbiteMm: number | null
  // IMPLANT
  implantBrand: string | null
  implantSize: string | null
  torqueNcm: number | null
  boneGraftUsed: boolean | null
  stage: number | null // 0=EXTRACTION 1=IMPLANT_PLACEMENT 2=HEALING 3=CROWN
}

export interface MedicalRecordResponse {
  medicalRecordId: string
  bookingId: string
  bookingCode: string
  patientId: string
  patientCode: string
  patientName: string
  doctorId: string
  doctorName: string
  // 0=SINGLE 1=BRACES 2=IMPLANT 3=CONSULTATION
  serviceType: number
  initialDiagnosis: string | null
  finalDiagnosis: string | null
  professionalConclusion: string | null
  followUpNote: string | null
  toothPosition: string | null
  reExaminationDate: string | null
  editedAfterDone: boolean
  lastEditedAt: string | null
  entries: RecordEntryResponse[]
  createdAt: string
  updatedAt: string
}

export interface CreateMedicalRecordRequest {
  // serviceType không cần gửi từ FE, BE tự lấy từ booking.doctorSchedule.service.serviceType
  toothPosition?: string
  initialDiagnosis?: string
  finalDiagnosis?: string
  followUpNote?: string
  reExaminationDate?: string
}

export interface UpdateMedicalRecordRequest {
  initialDiagnosis?: string
  finalDiagnosis?: string
  professionalConclusion?: string
  followUpNote?: string
  toothPosition?: string
  reExaminationDate?: string
}

export interface AmendMedicalRecordRequest extends UpdateMedicalRecordRequest {
  reason: string
}

// Field áp dụng tuỳ serviceType, các field không liên quan để trống
export interface CreateRecordEntryRequest {
  chiefComplaint?: string
  examinationNote?: string
  treatmentNote?: string
  usedMaterials?: string
  reExaminationDate?: string
  // SINGLE
  procedureCode?: string
  procedureDetail?: string
  // BRACES
  bracketType?: string
  archWireSize?: string
  adjustmentNote?: string
  overjetMm?: number
  overbiteMm?: number
  // IMPLANT
  implantBrand?: string
  implantSize?: string
  torqueNcm?: number
  boneGraftUsed?: boolean
  stage?: number
}

export type UpdateRecordEntryRequest = CreateRecordEntryRequest


// Bác sĩ xem phiếu khám theo bookingId — ném lỗi 404 nếu chưa có phiếu khám nào
export const getMedicalRecordByBooking = (bookingId: string) =>
  api.get<ApiResponse<MedicalRecordResponse>>(`/doctor/bookings/${bookingId}/medical-record`)

// Bệnh nhân xem phiếu khám theo bookingId (B52) — chỉ đọc, chỉ khả dụng khi booking đã DONE
export const getMedicalRecordByBookingForPatient = (bookingId: string) =>
  api.get<ApiResponse<MedicalRecordResponse>>(`/patient/bookings/${bookingId}/medical-record`)

// Tạo phiếu khám mới cho booking đang IN_PROGRESS
export const createMedicalRecord = (bookingId: string, data: CreateMedicalRecordRequest) =>
  api.post<ApiResponse<MedicalRecordResponse>>(`/doctor/bookings/${bookingId}/medical-record`, data)

// Cập nhật thông tin chính của phiếu khám (cho phép sửa cả sau DONE)
export const updateMedicalRecord = (medicalRecordId: string, data: UpdateMedicalRecordRequest) =>
  api.put<ApiResponse<MedicalRecordResponse>>(`/doctor/medical-records/${medicalRecordId}`, data)

// Bổ sung phiếu khám sau DONE trong cùng ngày, bắt buộc có lý do để lưu audit.
export const amendMedicalRecord = (medicalRecordId: string, data: AmendMedicalRecordRequest) =>
  api.post<ApiResponse<MedicalRecordResponse>>(`/doctor/medical-records/${medicalRecordId}/amend`, data)

// Thêm chi tiết khám (entry) vào phiếu khám đã có
export const addRecordEntry = (medicalRecordId: string, data: CreateRecordEntryRequest) =>
  api.post<ApiResponse<MedicalRecordResponse>>(`/doctor/medical-records/${medicalRecordId}/entries`, data)

// Cập nhật một entry chi tiết đã có
export const updateRecordEntry = (recordEntryId: string, data: UpdateRecordEntryRequest) =>
  api.put<ApiResponse<MedicalRecordResponse>>(`/doctor/record-entries/${recordEntryId}`, data)

// Bất kỳ bác sĩ nào xem toàn bộ lịch sử khám của bệnh nhân theo patientId — chỉ đọc
export const getDoctorPatientHistory = (patientId: string) =>
  api.get<ApiResponse<MedicalRecordResponse[]>>(`/doctor/patients/${patientId}/medical-history`)

// Admin xem phiếu khám theo bookingId — dùng trong trang chi tiết bác sĩ, chỉ đọc
export const getAdminMedicalRecordByBooking = (bookingId: string) =>
  api.get<ApiResponse<MedicalRecordResponse>>(`/admin/bookings/${bookingId}/medical-record`)

// Lễ tân xem phiếu khám theo bookingId — chỉ đọc, dùng trong trang chi tiết ca khám
export const getReceptionistMedicalRecordByBooking = (bookingId: string) =>
  api.get<ApiResponse<MedicalRecordResponse>>(`/receptionist/patient-management/bookings/${bookingId}/medical-record`)
