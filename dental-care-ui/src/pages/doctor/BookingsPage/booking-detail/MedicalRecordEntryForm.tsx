import { useState } from "react";
import {
  addRecordEntry,
  updateRecordEntry,
  type RecordEntryResponse,
  type CreateRecordEntryRequest,
} from "../../../../api/medicalRecordApi";
import { toast } from "sonner";
import { IMPLANT_STAGE_LABEL } from "./bookingDetailConstants";

// Hiển thị chi tiết các field lâm sàng của một lần khám theo loại dịch vụ
export function EntryDetailFields({
  entry,
  serviceType,
}: {
  entry: RecordEntryResponse;
  serviceType: number;
}) {
  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-neutral-700">
      {entry.chiefComplaint && (
        <div className="col-span-2">
          <span className="form-label inline">Lý do khám: </span>{entry.chiefComplaint}
        </div>
      )}
      {entry.examinationNote && (
        <div className="col-span-2">
          <span className="form-label inline">Ghi chú khám: </span>{entry.examinationNote}
        </div>
      )}
      {entry.treatmentNote && (
        <div className="col-span-2">
          <span className="form-label inline">Ghi chú điều trị: </span>{entry.treatmentNote}
        </div>
      )}
      {entry.usedMaterials && (
        <div><span className="form-label inline">Vật liệu: </span>{entry.usedMaterials}</div>
      )}
      {entry.reExaminationDate && (
        <div><span className="form-label inline">Hẹn tái khám: </span>{entry.reExaminationDate}</div>
      )}

      {/* Khám đơn lẻ / Tư vấn */}
      {serviceType === 0 && (
        <>
          {entry.procedureCode && (
            <div><span className="form-label inline">Mã thủ thuật: </span>{entry.procedureCode}</div>
          )}
          {entry.procedureDetail && (
            <div className="col-span-2"><span className="form-label inline">Chi tiết: </span>{entry.procedureDetail}</div>
          )}
        </>
      )}

      {/* Niềng răng */}
      {serviceType === 1 && (
        <>
          {entry.bracketType && (
            <div><span className="form-label inline">Loại mắc cài: </span>{entry.bracketType}</div>
          )}
          {entry.archWireSize && (
            <div><span className="form-label inline">Dây cung: </span>{entry.archWireSize}</div>
          )}
          {entry.adjustmentNote && (
            <div className="col-span-2"><span className="form-label inline">Ghi chú chỉnh nha: </span>{entry.adjustmentNote}</div>
          )}
          {entry.overjetMm != null && (
            <div><span className="form-label inline">Overjet: </span>{entry.overjetMm} mm</div>
          )}
          {entry.overbiteMm != null && (
            <div><span className="form-label inline">Overbite: </span>{entry.overbiteMm} mm</div>
          )}
        </>
      )}

      {/* Implant */}
      {serviceType === 2 && (
        <>
          {entry.implantBrand && (
            <div><span className="form-label inline">Hãng Implant: </span>{entry.implantBrand}</div>
          )}
          {entry.implantSize && (
            <div><span className="form-label inline">Kích thước: </span>{entry.implantSize}</div>
          )}
          {entry.torqueNcm != null && (
            <div><span className="form-label inline">Lực xoắn: </span>{entry.torqueNcm} Ncm</div>
          )}
          {entry.boneGraftUsed != null && (
            <div><span className="form-label inline">Ghép xương: </span>{entry.boneGraftUsed ? "Có" : "Không"}</div>
          )}
          {entry.stage != null && (
            <div><span className="form-label inline">Giai đoạn: </span>{IMPLANT_STAGE_LABEL[entry.stage]}</div>
          )}
        </>
      )}
    </div>
  );
}

// Form thêm mới hoặc chỉnh sửa chi tiết một lần khám — dùng chung cho cả hai trường hợp
export function EntryForm({
  medicalRecordId,
  serviceType,
  initialValues,
  recordEntryId,
  onCancel,
  onSaved,
}: {
  medicalRecordId: string;
  serviceType: number;
  initialValues?: RecordEntryResponse;
  recordEntryId?: string;
  onCancel: () => void;
  onSaved: () => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<CreateRecordEntryRequest>({
    chiefComplaint: initialValues?.chiefComplaint ?? "",
    examinationNote: initialValues?.examinationNote ?? "",
    treatmentNote: initialValues?.treatmentNote ?? "",
    usedMaterials: initialValues?.usedMaterials ?? "",
    reExaminationDate: initialValues?.reExaminationDate ?? "",
    procedureCode: initialValues?.procedureCode ?? "",
    procedureDetail: initialValues?.procedureDetail ?? "",
    bracketType: initialValues?.bracketType ?? "",
    archWireSize: initialValues?.archWireSize ?? "",
    adjustmentNote: initialValues?.adjustmentNote ?? "",
    overjetMm: initialValues?.overjetMm ?? undefined,
    overbiteMm: initialValues?.overbiteMm ?? undefined,
    implantBrand: initialValues?.implantBrand ?? "",
    implantSize: initialValues?.implantSize ?? "",
    torqueNcm: initialValues?.torqueNcm ?? undefined,
    boneGraftUsed: initialValues?.boneGraftUsed ?? undefined,
    stage: initialValues?.stage ?? undefined,
  });

  const set = <K extends keyof CreateRecordEntryRequest>(
    key: K,
    value: CreateRecordEntryRequest[K],
  ) => setForm((prev) => ({ ...prev, [key]: value }));

  // Loại bỏ chuỗi rỗng khỏi payload trước khi gửi lên BE, tránh ghi đè giá trị có nghĩa bằng ""
  const cleanPayload = (): CreateRecordEntryRequest => {
    const cleaned: CreateRecordEntryRequest = { ...form };
    Object.keys(cleaned).forEach((k) => {
      const key = k as keyof CreateRecordEntryRequest;
      if (cleaned[key] === "") (cleaned as Record<string, unknown>)[key] = undefined;
    });
    return cleaned;
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      if (recordEntryId) {
        await updateRecordEntry(recordEntryId, cleanPayload());
      } else {
        await addRecordEntry(medicalRecordId, cleanPayload());
      }
      toast.success("Lưu chi tiết khám thành công.");
      await onSaved();
    } catch {
      toast.error("Lưu chi tiết khám thất bại.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      <div>
        <label className="form-label">Lý do khám</label>
        <input className="form-input" value={form.chiefComplaint} onChange={(e) => set("chiefComplaint", e.target.value)} />
      </div>
      <div>
        <label className="form-label">Ghi chú khám</label>
        <textarea className="form-input" rows={2} value={form.examinationNote} onChange={(e) => set("examinationNote", e.target.value)} />
      </div>
      <div>
        <label className="form-label">Ghi chú điều trị</label>
        <textarea className="form-input" rows={2} value={form.treatmentNote} onChange={(e) => set("treatmentNote", e.target.value)} />
      </div>
      <div>
        <label className="form-label">Vật liệu sử dụng</label>
        <input className="form-input" value={form.usedMaterials} onChange={(e) => set("usedMaterials", e.target.value)} />
      </div>
      <div>
        <label className="form-label">Ngày tái khám</label>
        <input type="date" className="form-input" value={form.reExaminationDate} onChange={(e) => set("reExaminationDate", e.target.value)} />
      </div>

      {/* Khám đơn lẻ */}
      {serviceType === 0 && (
        <>
          <div>
            <label className="form-label">Mã thủ thuật</label>
            <input className="form-input" value={form.procedureCode} onChange={(e) => set("procedureCode", e.target.value)} />
          </div>
          <div>
            <label className="form-label">Chi tiết thủ thuật</label>
            <textarea className="form-input" rows={2} value={form.procedureDetail} onChange={(e) => set("procedureDetail", e.target.value)} />
          </div>
        </>
      )}

      {/* Niềng răng */}
      {serviceType === 1 && (
        <>
          <div>
            <label className="form-label">Loại mắc cài</label>
            <input className="form-input" value={form.bracketType} onChange={(e) => set("bracketType", e.target.value)} />
          </div>
          <div>
            <label className="form-label">Kích thước dây cung</label>
            <input className="form-input" value={form.archWireSize} onChange={(e) => set("archWireSize", e.target.value)} />
          </div>
          <div>
            <label className="form-label">Ghi chú chỉnh nha</label>
            <textarea className="form-input" rows={2} value={form.adjustmentNote} onChange={(e) => set("adjustmentNote", e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="form-label">Overjet (mm)</label>
              <input
                type="number"
                className="form-input"
                value={form.overjetMm ?? ""}
                onChange={(e) => set("overjetMm", e.target.value ? Number(e.target.value) : undefined)}
              />
            </div>
            <div>
              <label className="form-label">Overbite (mm)</label>
              <input
                type="number"
                className="form-input"
                value={form.overbiteMm ?? ""}
                onChange={(e) => set("overbiteMm", e.target.value ? Number(e.target.value) : undefined)}
              />
            </div>
          </div>
        </>
      )}

      {/* Implant */}
      {serviceType === 2 && (
        <>
          <div>
            <label className="form-label">Hãng Implant</label>
            <input className="form-input" value={form.implantBrand} onChange={(e) => set("implantBrand", e.target.value)} />
          </div>
          <div>
            <label className="form-label">Kích thước Implant</label>
            <input className="form-input" value={form.implantSize} onChange={(e) => set("implantSize", e.target.value)} />
          </div>
          <div>
            <label className="form-label">Lực xoắn (Ncm)</label>
            <input
              type="number"
              className="form-input"
              value={form.torqueNcm ?? ""}
              onChange={(e) => set("torqueNcm", e.target.value ? Number(e.target.value) : undefined)}
            />
          </div>
          <div>
            <label className="form-label">Ghép xương</label>
            <select
              className="form-input"
              value={form.boneGraftUsed === undefined ? "" : String(form.boneGraftUsed)}
              onChange={(e) => set("boneGraftUsed", e.target.value === "" ? undefined : e.target.value === "true")}
            >
              <option value="">Chưa xác định</option>
              <option value="true">Có</option>
              <option value="false">Không</option>
            </select>
          </div>
          <div>
            <label className="form-label">Giai đoạn Implant</label>
            <select
              className="form-input"
              value={form.stage ?? ""}
              onChange={(e) => set("stage", e.target.value === "" ? undefined : Number(e.target.value))}
            >
              <option value="">Chưa xác định</option>
              {Object.entries(IMPLANT_STAGE_LABEL).map(([val, label]) => (
                <option key={val} value={val}>{label}</option>
              ))}
            </select>
          </div>
        </>
      )}

      <div className="flex gap-2 pt-1">
        <button className="btn btn-primary" disabled={saving} onClick={handleSave}>
          {saving ? "Đang lưu..." : "Lưu chi tiết"}
        </button>
        <button className="btn btn-secondary" onClick={onCancel}>Huỷ</button>
      </div>
    </div>
  );
}

// Một dòng lần khám có thể mở rộng để xem hoặc chỉnh sửa chi tiết
export function EntryRow({
  entry,
  serviceType,
  editable,
  expanded,
  onToggle,
  onChanged,
}: {
  entry: RecordEntryResponse;
  serviceType: number;
  editable: boolean;
  expanded: boolean;
  onToggle: () => void;
  onChanged: () => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);

  return (
    <div className="border border-neutral-200 rounded-xl overflow-hidden">
      <button
        className="w-full flex items-center justify-between px-4 py-2.5 text-left text-xs bg-neutral-50 hover:bg-neutral-100 transition-colors"
        onClick={onToggle}
      >
        <span className="text-neutral-700 font-medium">
          Lần khám #{entry.entryOrder} &nbsp;·&nbsp; {entry.visitDate}
        </span>
        <span className="text-neutral-400 text-base">{expanded ? "−" : "+"}</span>
      </button>
      {expanded && (
        <div className="px-4 py-3 text-xs space-y-2 bg-surface-raised">
          {!editing ? (
            <>
              <EntryDetailFields entry={entry} serviceType={serviceType} />
              {editable && (
                <button className="btn btn-secondary mt-1" onClick={() => setEditing(true)}>
                  Sửa chi tiết
                </button>
              )}
            </>
          ) : (
            <EntryForm
              medicalRecordId=""
              serviceType={serviceType}
              initialValues={entry}
              recordEntryId={entry.recordEntryId}
              onCancel={() => setEditing(false)}
              onSaved={async () => {
                setEditing(false);
                await onChanged();
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}
