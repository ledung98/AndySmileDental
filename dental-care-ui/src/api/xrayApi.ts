import api from './axios';

export interface XRayImageResponse {
  id: number;
  imageUrl: string;
  caption: string | null;
  uploadedAt: string;
}

/* Bác sĩ upload ảnh X-quang cho 1 phiếu khám */
export const uploadXRay = async (
  medicalRecordId: string,
  file: File,
  caption?: string,
  reason?: string
): Promise<XRayImageResponse> => {
  const form = new FormData();
  form.append('file', file);
  if (caption) form.append('caption', caption);
  // Lý do bổ sung, Backend bắt buộc khi ca đã hoàn thành chuyên môn
  if (reason) form.append('reason', reason);
  const res = await api.post(
    `/doctor/medical-records/${medicalRecordId}/xray`,
    form,
    { headers: { 'Content-Type': 'multipart/form-data' } }
  );
  return res.data.data;
};

/* Bác sĩ lấy danh sách ảnh của 1 phiếu khám */
export const getDoctorXRayList = async (
  medicalRecordId: string
): Promise<XRayImageResponse[]> => {
  const res = await api.get(`/doctor/medical-records/${medicalRecordId}/xray`);
  return res.data.data;
};

/* Bác sĩ xóa 1 ảnh */
export const deleteXRay = async (imageId: number, reason?: string): Promise<void> => {
  await api.delete(`/doctor/xray/${imageId}`, { params: reason ? { reason } : undefined });
};

/* Bệnh nhân xem ảnh của phiếu khám (readonly) */
export const getPatientXRayList = async (
  medicalRecordId: string
): Promise<XRayImageResponse[]> => {
  const res = await api.get(`/patient/medical-records/${medicalRecordId}/xray`);
  return res.data.data;
};
