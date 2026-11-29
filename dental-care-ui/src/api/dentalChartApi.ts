import api from './axios';

export type ToothCondition =
  | 'NORMAL'
  | 'CARIES'
  | 'FILLED'
  | 'CROWN'
  | 'IMPLANT'
  | 'MISSING';

export interface ToothRecordResponse {
  id: number;
  toothNumber: number;
  condition: ToothCondition;
  notes: string | null;
  recordedAt: string;
}

export interface DentalChartResponse {
  medicalRecordId: string;
  teeth: ToothRecordResponse[];
}

export interface ToothEntry {
  toothNumber: number;
  condition: ToothCondition;
  notes?: string;
}

/* Bác sĩ lưu toàn bộ sơ đồ răng của 1 phiếu khám; reason bắt buộc khi bổ sung sau hoàn thành */
export const saveDentalChart = async (
  medicalRecordId: string,
  teeth: ToothEntry[],
  reason?: string
): Promise<DentalChartResponse> => {
  const res = await api.put(`/doctor/medical-records/${medicalRecordId}/dental-chart`, { teeth, reason });
  return res.data.data;
};

/* Bác sĩ lấy sơ đồ răng của 1 phiếu khám */
export const getDoctorDentalChart = async (
  medicalRecordId: string
): Promise<DentalChartResponse> => {
  const res = await api.get(`/doctor/medical-records/${medicalRecordId}/dental-chart`);
  return res.data.data;
};

/* Bệnh nhân xem sơ đồ răng (readonly) */
export const getPatientDentalChart = async (
  medicalRecordId: string
): Promise<DentalChartResponse> => {
  const res = await api.get(`/patient/medical-records/${medicalRecordId}/dental-chart`);
  return res.data.data;
};

/* Bác sĩ xem lịch sử tình trạng răng của bệnh nhân */
export const getDentalHistory = async (
  patientProfileId: string
): Promise<Record<number, ToothRecordResponse[]>> => {
  const res = await api.get(`/doctor/patients/${patientProfileId}/dental-history`);
  return res.data.data;
};
