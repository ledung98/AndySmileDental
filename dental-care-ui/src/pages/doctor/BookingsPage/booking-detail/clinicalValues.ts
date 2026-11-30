// Kiểu dữ liệu và hàm thuần của phiếu khám, dùng chung cho form tạo mới, form sửa và trang chi tiết ca
import type { MedicalRecordResponse } from "../../../../api/medicalRecordApi";

export interface ClinicalValues {
  chiefComplaint: string;
  diagnosis: string;
  followUp: string;
  finalDiagnosis: string;
  examinationNote: string;
  usedMaterials: string;
  reExaminationDate: string;
}

export const emptyClinicalValues: ClinicalValues = {
  chiefComplaint: "",
  diagnosis: "",
  followUp: "",
  finalDiagnosis: "",
  examinationNote: "",
  usedMaterials: "",
  reExaminationDate: "",
};

// Danh sách ô bắt buộc trước khi hoàn thành ca, khớp ClinicalCompletionValidator ở Backend
export function missingClinicalFields(v: { chiefComplaint: string; diagnosis: string; followUp: string; finalDiagnosis?: string }) {
  return {
    chiefComplaint: !v.chiefComplaint.trim(),
    diagnosis: !v.diagnosis.trim() && !(v.finalDiagnosis ?? "").trim(),
    followUp: !v.followUp.trim(),
  };
}

// Lấy giá trị form từ phiếu khám; hướng xử lý lưu một nơi là followUpNote, dữ liệu cũ đọc thêm từ lần khám
export function clinicalValuesOf(record: MedicalRecordResponse): ClinicalValues {
  const entry = record.entries[0];
  return {
    chiefComplaint: entry?.chiefComplaint ?? "",
    diagnosis: record.initialDiagnosis ?? "",
    followUp: record.followUpNote ?? entry?.treatmentNote ?? "",
    finalDiagnosis: record.finalDiagnosis ?? "",
    examinationNote: entry?.examinationNote ?? "",
    usedMaterials: entry?.usedMaterials ?? "",
    reExaminationDate: record.reExaminationDate ?? "",
  };
}
