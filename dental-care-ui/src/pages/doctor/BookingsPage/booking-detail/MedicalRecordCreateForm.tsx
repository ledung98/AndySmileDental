import { useState } from "react";
import { createMedicalRecord } from "../../../../api/medicalRecordApi";
import { toast } from "sonner";
import { SERVICE_TYPE_LABEL } from "./bookingDetailConstants";

// State mặc định cho từng loại dịch vụ — dùng để reset field khi đổi loại
const DEFAULT_FORM = {
  serviceType: 0,
  initialDiagnosis: "",
  toothPosition: "",
  reExaminationDate: "",
  // Khám đơn lẻ / Tư vấn
  procedureCode: "",
  procedureDetail: "",
  // Niềng răng
  bracketType: "",
  archWireSize: "",
  adjustmentNote: "",
  overjetMm: "" as string,
  overbiteMm: "" as string,
  // Implant
  implantBrand: "",
  implantSize: "",
  torqueNcm: "" as string,
  boneGraftUsed: "" as string,
  stage: "" as string,
};

type FormState = typeof DEFAULT_FORM;

interface Props {
  bookingId: string;
  isDone: boolean;
  onCreated: () => Promise<void>;
  onCancel: () => void;
}

// Form tạo phiếu khám mới — template field thay đổi theo loại dịch vụ được chọn
export function MedicalRecordCreateForm({ bookingId, onCreated, onCancel }: Props) {
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<FormState>({ ...DEFAULT_FORM });

  // Khi đổi loại dịch vụ: giữ các field chung, reset toàn bộ field chuyên biệt
  const handleServiceTypeChange = (newType: number) => {
    setForm({
      ...DEFAULT_FORM,
      serviceType: newType,
      initialDiagnosis: form.initialDiagnosis,
      reExaminationDate: form.reExaminationDate,
      // toothPosition chỉ giữ lại nếu loại mới vẫn dùng field này (không phải Niềng răng)
      toothPosition: newType === 1 ? "" : form.toothPosition,
    });
  };

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleCreate = async () => {
    setSaving(true);
    try {
      const st = form.serviceType;
      await createMedicalRecord(bookingId, {
        serviceType: st,
        initialDiagnosis: form.initialDiagnosis || undefined,
        // toothPosition không áp dụng cho Niềng răng
        toothPosition: st !== 1 ? (form.toothPosition || undefined) : undefined,
        reExaminationDate: form.reExaminationDate || undefined,
      });
      toast.success("Tạo phiếu khám thành công.");
      await onCreated();
    } catch {
      toast.error("Tạo phiếu khám thất bại. Vui lòng kiểm tra lại.");
    } finally {
      setSaving(false);
    }
  };

  // Kiểm tra loại để hiện đúng nhóm field chuyên biệt
  const isSingleOrConsult = form.serviceType === 0 || form.serviceType === 3;
  const isBraces = form.serviceType === 1;
  const isImplant = form.serviceType === 2;

  return (
    <div className="space-y-4">

      {/* Loại dịch vụ — chọn trước, quyết định template bên dưới */}
      <div>
        <label className="form-label">Loại dịch vụ</label>
        <select
          className="form-input"
          value={form.serviceType}
          onChange={(e) => handleServiceTypeChange(Number(e.target.value))}
        >
          {Object.entries(SERVICE_TYPE_LABEL).map(([val, label]) => (
            <option key={val} value={val}>{label}</option>
          ))}
        </select>
      </div>

      {/* Chẩn đoán ban đầu — luôn hiển thị */}
      <div>
        <label className="form-label">Chẩn đoán ban đầu</label>
        <textarea
          className="form-input"
          rows={2}
          placeholder="Mô tả triệu chứng hoặc chẩn đoán sơ bộ"
          value={form.initialDiagnosis}
          onChange={(e) => set("initialDiagnosis", e.target.value)}
        />
      </div>

      {/* Vị trí răng — hiện cho Khám đơn lẻ, Tư vấn, Implant; ẩn cho Niềng răng */}
      {!isBraces && (
        <div>
          <label className="form-label">Vị trí răng (FDI, ví dụ: 16,17,26)</label>
          <input
            className="form-input"
            placeholder="Nhập số răng theo ký hiệu FDI"
            value={form.toothPosition}
            onChange={(e) => set("toothPosition", e.target.value)}
          />
        </div>
      )}

      {/* Ngày tái khám — luôn hiển thị */}
      <div>
        <label className="form-label">Ngày tái khám dự kiến</label>
        <input
          type="date"
          className="form-input"
          value={form.reExaminationDate}
          onChange={(e) => set("reExaminationDate", e.target.value)}
        />
      </div>

      {/* Field chuyên biệt: Khám đơn lẻ / Tư vấn */}
      {isSingleOrConsult && (
        <div className="space-y-3 border-t border-neutral-100 pt-3">
          <p className="text-xs text-neutral-400 font-medium uppercase tracking-wider">Thông tin thủ thuật (tùy chọn)</p>
          <div>
            <label className="form-label">Mã thủ thuật</label>
            <input
              className="form-input"
              placeholder="VD: D0140, D1110"
              value={form.procedureCode}
              onChange={(e) => set("procedureCode", e.target.value)}
            />
          </div>
          <div>
            <label className="form-label">Chi tiết thủ thuật</label>
            <textarea
              className="form-input"
              rows={2}
              placeholder="Mô tả thủ thuật đã thực hiện"
              value={form.procedureDetail}
              onChange={(e) => set("procedureDetail", e.target.value)}
            />
          </div>
        </div>
      )}

      {/* Field chuyên biệt: Niềng răng */}
      {isBraces && (
        <div className="space-y-3 border-t border-neutral-100 pt-3">
          <p className="text-xs text-neutral-400 font-medium uppercase tracking-wider">Thông tin chỉnh nha (tùy chọn)</p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="form-label">Loại mắc cài</label>
              <input
                className="form-input"
                placeholder="VD: Kim loại, Sứ, Trong suốt"
                value={form.bracketType}
                onChange={(e) => set("bracketType", e.target.value)}
              />
            </div>
            <div>
              <label className="form-label">Kích thước dây cung</label>
              <input
                className="form-input"
                placeholder="VD: 0.014 NiTi"
                value={form.archWireSize}
                onChange={(e) => set("archWireSize", e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="form-label">Ghi chú chỉnh nha</label>
            <textarea
              className="form-input"
              rows={2}
              placeholder="Ghi chú về điều chỉnh trong buổi này"
              value={form.adjustmentNote}
              onChange={(e) => set("adjustmentNote", e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="form-label">Overjet (mm)</label>
              <input
                type="number"
                className="form-input"
                value={form.overjetMm}
                onChange={(e) => set("overjetMm", e.target.value)}
              />
            </div>
            <div>
              <label className="form-label">Overbite (mm)</label>
              <input
                type="number"
                className="form-input"
                value={form.overbiteMm}
                onChange={(e) => set("overbiteMm", e.target.value)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Field chuyên biệt: Implant */}
      {isImplant && (
        <div className="space-y-3 border-t border-neutral-100 pt-3">
          <p className="text-xs text-neutral-400 font-medium uppercase tracking-wider">Thông tin Implant (tùy chọn)</p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="form-label">Hãng Implant</label>
              <input
                className="form-input"
                placeholder="VD: Nobel Biocare, Straumann"
                value={form.implantBrand}
                onChange={(e) => set("implantBrand", e.target.value)}
              />
            </div>
            <div>
              <label className="form-label">Kích thước (ĐK x Dài)</label>
              <input
                className="form-input"
                placeholder="VD: 3.5 x 11.5 mm"
                value={form.implantSize}
                onChange={(e) => set("implantSize", e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="form-label">Lực xoắn (Ncm)</label>
              <input
                type="number"
                className="form-input"
                value={form.torqueNcm}
                onChange={(e) => set("torqueNcm", e.target.value)}
              />
            </div>
            <div>
              <label className="form-label">Ghép xương</label>
              <select
                className="form-input"
                value={form.boneGraftUsed}
                onChange={(e) => set("boneGraftUsed", e.target.value)}
              >
                <option value="">Chưa xác định</option>
                <option value="true">Có</option>
                <option value="false">Không</option>
              </select>
            </div>
          </div>
          <div>
            <label className="form-label">Giai đoạn Implant</label>
            <select
              className="form-input"
              value={form.stage}
              onChange={(e) => set("stage", e.target.value)}
            >
              <option value="">Chưa xác định</option>
              <option value="0">Giai đoạn 1 — Đặt implant</option>
              <option value="1">Giai đoạn 2 — Mở nướu lắp trụ</option>
              <option value="2">Giai đoạn 3 — Phục hình</option>
            </select>
          </div>
        </div>
      )}

      <div className="flex gap-2 pt-1">
        <button className="btn btn-primary" disabled={saving} onClick={handleCreate}>
          {saving ? "Đang lưu..." : "Lưu phiếu khám"}
        </button>
        <button className="btn btn-secondary" onClick={onCancel}>Huỷ</button>
      </div>
    </div>
  );
}
