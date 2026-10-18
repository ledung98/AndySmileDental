import axiosInstance from "./axios";
import type { AxiosResponse } from "axios";
import type {
  TreatmentPlanResponse,
  TreatmentSessionResponse,
  CreateTreatmentPlanRequest,
  AddTreatmentSessionRequest,
  UpdateTreatmentSessionRequest,
  MarkSessionDoneRequest,
  ScheduleFollowUpRequest,
} from "../types/treatmentPlan";

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

interface PageData<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

// Bác sĩ tạo kế hoạch điều trị mới (BRACES hoặc IMPLANT)
export const createTreatmentPlan = (
  data: CreateTreatmentPlanRequest,
): Promise<AxiosResponse<ApiResponse<TreatmentPlanResponse>>> =>
  axiosInstance.post(`/doctor/treatment-plans`, data);

// Bác sĩ lấy danh sách kế hoạch điều trị của mình
export const getMyTreatmentPlans = (): Promise<
  AxiosResponse<ApiResponse<TreatmentPlanResponse[]>>
> => axiosInstance.get(`/doctor/treatment-plans`);

// Bác sĩ lấy chi tiết 1 kế hoạch điều trị kèm sessions/payment schedules
export const getTreatmentPlanById = (
  planId: string,
): Promise<AxiosResponse<ApiResponse<TreatmentPlanResponse>>> =>
  axiosInstance.get(`/doctor/treatment-plans/${planId}`);

// Lấy danh sách kế hoạch điều trị theo patientProfile — dùng để biết profile
// đã có plan ACTIVE chưa, qua đó đổi label nút "Tạo"/"Xem kế hoạch điều trị"
export const getTreatmentPlansByProfile = (
  profileId: string,
): Promise<AxiosResponse<ApiResponse<TreatmentPlanResponse[]>>> =>
  axiosInstance.get(`/doctor/treatment-plans/by-profile/${profileId}`);

// Bác sĩ thêm session thủ công vào plan IMPLANT
export const addTreatmentSession = (
  planId: string,
  data: AddTreatmentSessionRequest,
): Promise<AxiosResponse<ApiResponse<TreatmentSessionResponse>>> =>
  axiosInstance.post(`/doctor/treatment-plans/${planId}/sessions`, data);

// Bác sĩ cập nhật trạng thái session (DONE hoặc SKIPPED) — dùng cho luồng cũ
export const updateTreatmentSessionStatus = (
  planId: string,
  sessionId: string,
  data: UpdateTreatmentSessionRequest,
): Promise<AxiosResponse<ApiResponse<TreatmentSessionResponse>>> =>
  axiosInstance.patch(
    `/doctor/treatment-plans/${planId}/sessions/${sessionId}`,
    data,
  );

// Bác sĩ hoàn thành buổi khám: lưu actual_notes, chọn interval tái khám,
// hệ thống tăng completedSessions và tự động tạo booking tái khám nếu còn buổi tiếp theo
export const markSessionDone = (
  planId: string,
  sessionId: string,
  data: MarkSessionDoneRequest,
): Promise<AxiosResponse<ApiResponse<TreatmentSessionResponse>>> =>
  axiosInstance.patch(
    `/doctor/treatment-plans/${planId}/sessions/${sessionId}/done`,
    data,
  );

// Bác sĩ hẹn kiểm tra định kỳ sau khi plan hoàn thành lâm sàng,
// tạo booking FOLLOW_UP độc lập, trả về bookingId mới tạo
export const scheduleFollowUp = (
  planId: string,
  data: ScheduleFollowUpRequest,
): Promise<AxiosResponse<ApiResponse<string>>> =>
  axiosInstance.post(
    `/doctor/treatment-plans/${planId}/schedule-followup`,
    data,
  );

// Bác sĩ huỷ kế hoạch điều trị
export const cancelTreatmentPlan = (
  planId: string,
): Promise<AxiosResponse<ApiResponse<TreatmentPlanResponse>>> =>
  axiosInstance.patch(`/doctor/treatment-plans/${planId}/cancel`);

// Bệnh nhân lấy danh sách kế hoạch điều trị của tất cả profile thuộc account mình
export const getMyPatientTreatmentPlans = (): Promise<
  AxiosResponse<ApiResponse<TreatmentPlanResponse[]>>
> => axiosInstance.get(`/patient/treatment-plans`);

// Bệnh nhân lấy chi tiết 1 kế hoạch điều trị kèm sessions/payment schedules
export const getPatientTreatmentPlanById = (
  planId: string,
): Promise<AxiosResponse<ApiResponse<TreatmentPlanResponse>>> =>
  axiosInstance.get(`/patient/treatment-plans/${planId}`);

// Lễ tân lấy danh sách plan ACTIVE có hoạt động trong tháng chỉ định
// yearMonth dạng "yyyy-MM", mặc định tháng hiện tại nếu không truyền
export const getActiveTreatmentPlansThisMonth = (params: {
  yearMonth?: string;
  page?: number;
  size?: number;
  keyword?: string;
}): Promise<AxiosResponse<ApiResponse<PageData<TreatmentPlanResponse>>>> =>
  axiosInstance.get(`/receptionist/treatment-plans/active-this-month`, {
    params,
  });
