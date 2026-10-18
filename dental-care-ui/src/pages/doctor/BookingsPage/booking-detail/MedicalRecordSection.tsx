import { useState } from "react";
import {
  createMedicalRecord,
  updateMedicalRecord,
  type MedicalRecordResponse,
} from "../../../../api/medicalRecordApi";
import { toast } from "sonner";
import { SERVICE_TYPE_LABEL } from "./bookingDetailConstants";
import { EntryForm, EntryRow, EntryDetailFields } from "./MedicalRecordEntryForm";

// Khối phiếu khám lâm sàng: tạo mới, xem, sửa thông tin tổng quát và chi tiết từng lần khám
export function MedicalRecordSection({
  bookingId,
  medicalRecord,
  isDone,
  onChanged,
}: {
  bookingId: string;
  medicalRecord: MedicalRecordResponse | null;
  isDone: boolean;
  onChanged: () => Promise<void>;
}) {
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showEntryForm, setShowEntryForm] = useState(false);
  const [expandedEntry, setExpandedEntry] = useState<string | null>(null);

  // Form tạo mới phiếu khám — phân nhánh field theo loại dịch vụ ngay khi chọn
  const [form, setForm] = useState({
    serviceType: 0,
    initialDiagnosis: "",
    toothPosition: "",
    reExaminationDate: "",
  });

  // Chỉ cho sửa/thêm trong cùng ngày tạo phiếu — qua ngày khác chỉ xem
  const isEditableToday = medicalRecord
    ? new Date(medicalRecord.createdAt).toDateString() === new Date().toDateString()
    : true;

  const handleCreate = async () => {
    setSaving(true);
    try {
      await createMedicalRecord(bookingId, {
        serviceType: form.serviceType,
        initialDiagnosis: form.initialDiagnosis || undefined,
        toothPosition: form.toothPosition || undefined,
        reExaminationDate: form.reExaminationDate || undefined,
      });
      toast.success("Tạo phiếu khám thành công.");
      setCreating(false);
      await onChanged();
    } catch {
      toast.error("Tạo phiếu khám thất bại. Vui lòng kiểm tra lại thông tin.");
    } finally {
      setSaving(false);
    }
  };

  // Khi chưa có phiếu khám — hiển thị form tạo mới
  if (!medicalRecord) {
    return (
      <section className="card space-y-4">
        <div className="flex items-center gap-2 border-b border-neutral-100 pb-3">
          <span className="text-base font-medium text-neutral-800">Phiếu khám lâm sàng</span>
        </div>

        {isDone && !creating && (
          <p className="text-sm text-neutral-400">
            Lịch khám đã hoàn thành mà không lập phiếu khám. Bạn có thể tạo phiếu bổ sung nếu cần.
          </p>
        )}

        {!creating ? (
          <button className="btn btn-secondary" onClick={() => setCreating(true)}>
            {isDone ? "+ Tạo phiếu khám bổ sung" : "+ Tạo phiếu khám"}
          </button>
        ) : (
          <CreateRecordForm
            form={form}
            setForm={setForm}
            saving={saving}
            onSave={handleCreate}
            onCancel={() => setCreating(false)}
          />
        )}
      </section>
    );
  }

  // Đã có phiếu khám — hiển thị thông tin và chi tiết các lần khám
  return (
    <section className="card space-y-4">
      <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
        <span className="text-base font-medium text-neutral-800">Phiếu khám lâm sàng</span>
        <span className="badge badge-success">{SERVICE_TYPE_LABEL[medicalRecord.serviceType]}</span>
      </div>

      <MedicalRecordInfo
        medicalRecord={medicalRecord}
        editable={isEditableToday}
        onChanged={onChanged}
      />

      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-medium text-neutral-400 uppercase tracking-wider">
            Chi tiết khám ({medicalRecord.entries.length} lần)
          </h4>
        </div>

        {medicalRecord.entries.map((entry) => (
          <EntryRow
            key={entry.recordEntryId}
            entry={entry}
            serviceType={medicalRecord.serviceType}
            editable={isEditableToday}
            expanded={expandedEntry === entry.recordEntryId}
            onToggle={() =>
              setExpandedEntry(expandedEntry === entry.recordEntryId ? null : entry.recordEntryId)
            }
            onChanged={onChanged}
          />
        ))}

        {!isEditableToday ? (
          <p className="text-xs text-neutral-400 italic">
            Phiếu khám được tạo ngày khác — chỉ xem, không thể thêm/sửa chi tiết.
          </p>
        ) : !showEntryForm ? (
          <button className="btn btn-secondary" onClick={() => setShowEntryForm(true)}>
            + Thêm chi tiết khám
          </button>
        ) : (
          <EntryForm
            medicalRecordId={medicalRecord.medicalRecordId}
            serviceType={medicalRecord.serviceType}
            onCancel={() => setShowEntryForm(false)}
            onSaved={async () => {
              setShowEntryForm(false);
              await onChanged();
            }}
          />
        )}
      </div>
    </section>
  );
}

// Form tạo mới phiếu khám — hiển thị field chung và field template theo loại dịch vụ
// Khi bác sĩ chọn loại dịch vụ, form tự hiện thêm các field phù hợp
function CreateRecordForm({
  form,
  setForm,
  saving,
  onSave,
  onCancel,
}: {
  form: {
    serviceType: number;
    initialDiagnosis: string;
    toothPosition: string;
    reExaminationDate: string;
  };
  setForm: (f: typeof form) => void;
  saving: boolean;
  onSave: () => void;
  onCancel: () => void;
}) {
  const set = (key: string, value: string | number) =>
    setForm({ ...form, [key]: value });

  return (
    <div className="space-y-3">
      {/* Chọn loại dịch vụ — quyết định template field bên dưới */}
      <div>
        <label className="form-label">Loại dịch vụ</label>
        <div className="flex flex-wrap gap-2 mt-1">
          {[
            { value: 0, label: "Khám đơn lẻ" },
            { value: 3, label: "Tư vấn" },
            { value: 1, label: "Niềng răng" },
            { value: 2, label: "Implant" },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => set("serviceType", opt.value)}
              className={[
                "px-3 py-1.5 rounded-xl border text-sm transition-colors",
                form.serviceType === opt.value
                  ? "border-dental-500 bg-dental-50 text-dental-700"
                  : "border-neutral-200 text-neutral-600 hover:border-neutral-300",
              ].join(" ")}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Field chung: chẩn đoán ban đầu */}
      <div>
        <label className="form-label">Chẩn đoán ban đầu</label>
        <textarea
          className="form-input"
          rows={2}
          placeholder="Nhập chẩn đoán sơ bộ..."
          value={form.initialDiagnosis}
          onChange={(e) => set("initialDiagnosis", e.target.value)}
        />
      </div>

      {/* Field chung: vị trí răng — hiện với khám đơn lẻ, niềng, implant */}
      {(form.serviceType === 0 || form.serviceType === 1 || form.serviceType === 2) && (
        <div>
          <label className="form-label">
            Vị trí răng (FDI
            {form.serviceType === 1 ? " — răng cần chỉnh nha" : ""}
            {form.serviceType === 2 ? " — vị trí đặt implant" : ""}
            )
          </label>
          <input
            className="form-input"
            placeholder="Ví dụ: 16, 26, 36"
            value={form.toothPosition}
            onChange={(e) => set("toothPosition", e.target.value)}
          />
          <p className="text-xs text-neutral-400 mt-1">
            Ký hiệu FDI: hàm trên bên phải bắt đầu từ 11, hàm dưới từ 31
          </p>
        </div>
      )}

      {/* Template Niềng răng: hướng dẫn thêm field chuyên biệt sẽ nhập ở chi tiết buổi khám */}
      {form.serviceType === 1 && (
        <div className="rounded-xl border border-dental-100 bg-dental-50 px-4 py-3 text-xs text-dental-700 space-y-1">
          <p className="font-medium">Phiếu Niềng răng</p>
          <p>Sau khi tạo phiếu, thêm chi tiết từng buổi chỉnh nha (loại mắc cài, dây cung, Overjet/Overbite).</p>
        </div>
      )}

      {/* Template Implant: hướng dẫn tương tự */}
      {form.serviceType === 2 && (
        <div className="rounded-xl border border-dental-100 bg-dental-50 px-4 py-3 text-xs text-dental-700 space-y-1">
          <p className="font-medium">Phiếu Implant</p>
          <p>Sau khi tạo phiếu, thêm chi tiết từng giai đoạn (đặt implant, lành thương, phục hình).</p>
        </div>
      )}

      {/* Ngày tái khám dự kiến — chỉ hiện với tư vấn và khám đơn lẻ */}
      {(form.serviceType === 0 || form.serviceType === 3) && (
        <div>
          <label className="form-label">Ngày tái khám dự kiến</label>
          <input
            type="date"
            className="form-input"
            value={form.reExaminationDate}
            onChange={(e) => set("reExaminationDate", e.target.value)}
          />
        </div>
      )}

      <div className="flex gap-2 pt-1">
        <button className="btn btn-primary" disabled={saving} onClick={onSave}>
          {saving ? "Đang lưu..." : "Lưu phiếu khám"}
        </button>
        <button className="btn btn-secondary" onClick={onCancel}>
          Huỷ
        </button>
      </div>
    </div>
  );
}

// Hiển thị và chỉnh sửa thông tin tổng quát của phiếu khám
function MedicalRecordInfo({
  medicalRecord,
  editable,
  onChanged,
}: {
  medicalRecord: MedicalRecordResponse;
  editable: boolean;
  onChanged: () => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    initialDiagnosis: medicalRecord.initialDiagnosis ?? "",
    toothPosition: medicalRecord.toothPosition ?? "",
    reExaminationDate: medicalRecord.reExaminationDate ?? "",
  });

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateMedicalRecord(medicalRecord.medicalRecordId, {
        initialDiagnosis: form.initialDiagnosis || undefined,
        toothPosition: form.toothPosition || undefined,
        reExaminationDate: form.reExaminationDate || undefined,
      });
      toast.success("Cập nhật phiếu khám thành công.");
      setEditing(false);
      await onChanged();
    } catch {
      toast.error("Cập nhật phiếu khám thất bại.");
    } finally {
      setSaving(false);
    }
  };

  if (!editing) {
    return (
      <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm">
        <div>
          <div className="form-label">Chẩn đoán ban đầu</div>
          <div className="text-neutral-700">
            {medicalRecord.initialDiagnosis || <span className="text-neutral-400">Chưa có</span>}
          </div>
        </div>
        <div>
          <div className="form-label">Vị trí răng (FDI)</div>
          <div className="text-neutral-700">
            {medicalRecord.toothPosition || <span className="text-neutral-400">Chưa có</span>}
          </div>
        </div>
        <div>
          <div className="form-label">Ngày tái khám dự kiến</div>
          <div className="text-neutral-700">
            {medicalRecord.reExaminationDate || <span className="text-neutral-400">Chưa hẹn</span>}
          </div>
        </div>
        <div className="flex items-end">
          <button
            className="btn btn-secondary"
            onClick={() => setEditing(true)}
            disabled={!editable}
            title={editable ? undefined : "Phiếu khám tạo ngày khác, chỉ xem"}
          >
            Sửa thông tin
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div>
        <label className="form-label">Chẩn đoán ban đầu</label>
        <textarea
          className="form-input"
          rows={2}
          value={form.initialDiagnosis}
          onChange={(e) => setForm({ ...form, initialDiagnosis: e.target.value })}
        />
      </div>
      <div>
        <label className="form-label">Vị trí răng (FDI)</label>
        <input
          className="form-input"
          value={form.toothPosition}
          onChange={(e) => setForm({ ...form, toothPosition: e.target.value })}
        />
      </div>
      <div>
        <label className="form-label">Ngày tái khám dự kiến</label>
        <input
          type="date"
          className="form-input"
          value={form.reExaminationDate}
          onChange={(e) => setForm({ ...form, reExaminationDate: e.target.value })}
        />
      </div>
      <div className="flex gap-2">
        <button className="btn btn-primary" disabled={saving} onClick={handleSave}>
          Lưu
        </button>
        <button className="btn btn-secondary" onClick={() => setEditing(false)}>
          Huỷ
        </button>
      </div>
    </div>
  );
}

// Export thêm EntryDetailFields để PatientHistoryModal có thể dùng lại nếu cần
export { EntryDetailFields };
