// Các ô nhập của phiếu khám dùng chung cho tạo mới và sửa: 3 ô chính hiện sẵn, phần còn lại trong Thêm chi tiết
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

interface Props {
  idPrefix: string;
  values: ClinicalValues;
  onChange: (values: ClinicalValues) => void;
  showMissing?: boolean;
  /* Bổ sung sau hoàn thành: Lý do khám nằm ở lần khám, không sửa qua amendment */
  hideChiefComplaint?: boolean;
}

export function ClinicalFields({ idPrefix, values, onChange, showMissing = false, hideChiefComplaint = false }: Props) {
  const missing = missingClinicalFields(values);
  const set = (key: keyof ClinicalValues, value: string) => onChange({ ...values, [key]: value });
  const hasExtra = Boolean(values.finalDiagnosis || values.examinationNote || values.usedMaterials || values.reExaminationDate);

  // Một ô chính kèm lỗi tại chỗ khi bác sĩ đã bấm Hoàn thành mà còn thiếu
  const mainField = (key: "chiefComplaint" | "diagnosis" | "followUp", label: string, placeholder: string, multiline: boolean) => {
    const id = `${idPrefix}-${key}`;
    const invalid = showMissing && missing[key];
    const common = {
      id,
      className: `form-input ${invalid ? "border-red-400!" : ""}`,
      value: values[key],
      placeholder,
      "aria-invalid": invalid || undefined,
      "aria-describedby": invalid ? `${id}-error` : undefined,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(key, e.target.value),
    };
    return (
      <div>
        <label className="form-label" htmlFor={id}>{label}</label>
        {multiline ? <textarea rows={2} {...common} /> : <input {...common} />}
        {invalid && <p id={`${id}-error`} className="mt-1 text-xs text-red-600">Cần có trước khi hoàn thành ca.</p>}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {!hideChiefComplaint && mainField("chiefComplaint", "Lý do khám", "Ví dụ: Ê buốt răng hàm trên khi uống lạnh", false)}
      {mainField("diagnosis", "Chẩn đoán", "Ví dụ: Sâu ngà răng 16", true)}
      {mainField("followUp", "Hướng xử lý", "Ví dụ: Trám composite răng 16", true)}

      <details className="rounded-xl border border-neutral-100 px-3 py-2" open={hasExtra || undefined}>
        <summary className="cursor-pointer text-sm font-medium text-dental-700">
          Thêm chi tiết (tuỳ chọn)
        </summary>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <div>
            <label className="form-label" htmlFor={`${idPrefix}-final`}>Chẩn đoán xác định</label>
            <input id={`${idPrefix}-final`} className="form-input" value={values.finalDiagnosis} onChange={(e) => set("finalDiagnosis", e.target.value)} />
          </div>
          <div>
            <label className="form-label" htmlFor={`${idPrefix}-recheck`}>Hẹn tái khám</label>
            <input id={`${idPrefix}-recheck`} type="date" className="form-input" value={values.reExaminationDate} onChange={(e) => set("reExaminationDate", e.target.value)} />
          </div>
          {!hideChiefComplaint && <>
            <div>
              <label className="form-label" htmlFor={`${idPrefix}-exam`}>Ghi chú khám</label>
              <input id={`${idPrefix}-exam`} className="form-input" value={values.examinationNote} onChange={(e) => set("examinationNote", e.target.value)} />
            </div>
            <div>
              <label className="form-label" htmlFor={`${idPrefix}-materials`}>Vật liệu đã dùng</label>
              <input id={`${idPrefix}-materials`} className="form-input" placeholder="Ví dụ: Composite A2" value={values.usedMaterials} onChange={(e) => set("usedMaterials", e.target.value)} />
            </div>
          </>}
        </div>
      </details>
    </div>
  );
}
