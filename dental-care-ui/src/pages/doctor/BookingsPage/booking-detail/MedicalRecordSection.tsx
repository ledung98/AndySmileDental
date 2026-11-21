import { useState } from "react";
import {
  type MedicalRecordResponse,
} from "../../../../api/medicalRecordApi";
import { SERVICE_TYPE_LABEL } from "./bookingDetailConstants";
import { EntryForm, EntryRow, EntryDetailFields } from "./MedicalRecordEntryForm";
import { MedicalRecordCreateForm } from "./MedicalRecordCreateForm";
import { MedicalRecordInfo } from "./MedicalRecordInfo";
import DentalChartEditor from "../../../../components/dental/DentalChartEditor";

// Khối phiếu khám lâm sàng: mở hồ sơ mới, xem, sửa thông tin tổng quát và chi tiết từng lần khám
export function MedicalRecordSection({
  bookingId,
  medicalRecord,
  isDone,
  readOnly,
  canAmend,
  onChanged,
  bookingServiceType,
}: {
  bookingId: string;
  medicalRecord: MedicalRecordResponse | null;
  isDone: boolean;
  readOnly: boolean;
  canAmend: boolean;
  onChanged: () => Promise<void>;
  bookingServiceType?: number | null;
}) {
  const [creating, setCreating] = useState(!readOnly);
  const [showEntryForm, setShowEntryForm] = useState(false);
  const [showDentalChart, setShowDentalChart] = useState(false);
  const [expandedEntry, setExpandedEntry] = useState<string | null>(null);

  // Chỉ cho sửa/thêm trong cùng ngày tạo phiếu — qua ngày khác chỉ xem
  const isEditableToday = medicalRecord
    ? new Date(medicalRecord.createdAt).toDateString() === new Date().toDateString()
    : true;

  // Khi chưa có phiếu khám — hiển thị form mở hồ sơ mới
  if (!medicalRecord) {
    return (
      <section className="card space-y-4">
        <div className="flex items-center gap-2 border-b border-neutral-100 pb-3">
          <span className="text-base font-medium text-neutral-800">Phiếu khám lâm sàng</span>
        </div>

        {readOnly && !creating && (
          <p className="text-sm text-neutral-400">
            Lịch khám đã hoàn thành mà không lập phiếu khám. Bạn có thể tạo phiếu bổ sung nếu cần.
          </p>
        )}

        {!creating && !readOnly ? (
          <button className="btn btn-secondary" onClick={() => setCreating(true)}>
            {isDone ? "+ Tạo phiếu khám bổ sung" : "Ghi phiếu khám"}
          </button>
        ) : creating ? (
          <MedicalRecordCreateForm
            bookingId={bookingId}
            isDone={isDone}
            bookingServiceType={bookingServiceType}
            onCreated={async () => {
              setCreating(false);
              await onChanged();
            }}
            onCancel={() => setCreating(false)}
          />
        ) : (
          <p className="text-sm text-neutral-500">Phiếu khám đang ở chế độ chỉ đọc.</p>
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
        editable={isEditableToday && !readOnly}
        amendable={canAmend}
        onChanged={onChanged}
      />

      {(medicalRecord.serviceType === 1 || medicalRecord.serviceType === 2) && <div className="space-y-2 pt-1">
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
            editable={isEditableToday && !readOnly}
            expanded={expandedEntry === entry.recordEntryId}
            onToggle={() =>
              setExpandedEntry(expandedEntry === entry.recordEntryId ? null : entry.recordEntryId)
            }
            onChanged={onChanged}
          />
        ))}

        {!isEditableToday || readOnly ? (
          <p className="text-xs text-neutral-400 italic">
            Chi tiết khám đang ở chế độ chỉ đọc. Phần bổ sung sau hoàn tất phải dùng chức năng có lưu lý do phía trên.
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
      </div>}

      {(medicalRecord.serviceType === 0 || medicalRecord.serviceType === 3) && medicalRecord.entries.some((entry) =>
        entry.examinationNote || entry.usedMaterials || entry.procedureCode || entry.procedureDetail || entry.reExaminationDate
      ) && (
        <details className="border-t border-neutral-100 pt-3 text-sm text-neutral-600">
          <summary className="cursor-pointer">Xem chi tiết khám đã lưu trước đây</summary>
          <div className="mt-3 space-y-2">
            {medicalRecord.entries.map((entry) => (
              <EntryDetailFields key={entry.recordEntryId} entry={entry} serviceType={medicalRecord.serviceType} />
            ))}
          </div>
        </details>
      )}

      {/* Sơ đồ răng chỉ tải khi bác sĩ cần dùng để trang khám gọn và nhẹ hơn. */}
      <div className="space-y-3 border-t border-neutral-100 pt-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-medium text-neutral-700">Sơ đồ răng</h4>
            <p className="mt-0.5 text-xs text-neutral-400">Ghi nhận tình trạng theo số răng FDI khi cần.</p>
          </div>
          <button type="button" className="btn btn-secondary" onClick={() => setShowDentalChart((value) => !value)}>
            {showDentalChart ? "Ẩn sơ đồ" : "Mở sơ đồ răng"}
          </button>
        </div>
        {showDentalChart && <DentalChartEditor medicalRecordId={medicalRecord.medicalRecordId} />}
      </div>
    </section>
  );
}

// Export thêm EntryDetailFields để PatientHistoryModal có thể dùng lại nếu cần
export { EntryDetailFields };

