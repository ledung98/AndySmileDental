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
  onChanged,
  bookingServiceType,
}: {
  bookingId: string;
  medicalRecord: MedicalRecordResponse | null;
  isDone: boolean;
  onChanged: () => Promise<void>;
  bookingServiceType?: number | null;
}) {
  const [creating, setCreating] = useState(false);
  const [showEntryForm, setShowEntryForm] = useState(false);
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

        {isDone && !creating && (
          <p className="text-sm text-neutral-400">
            Lịch khám đã hoàn thành mà không lập phiếu khám. Bạn có thể tạo phiếu bổ sung nếu cần.
          </p>
        )}

        {!creating ? (
          <button className="btn btn-secondary" onClick={() => setCreating(true)}>
            {isDone ? "+ Tạo phiếu khám bổ sung" : "+ Mở hồ sơ khám"}
          </button>
        ) : (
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

      {/* Sơ đồ răng — bác sĩ ghi nhận tình trạng từng răng */}
      <div className="space-y-2 pt-1">
        <h4 className="text-xs font-medium text-neutral-400 uppercase tracking-wider">
          Sơ đồ răng
        </h4>
        <DentalChartEditor medicalRecordId={medicalRecord.medicalRecordId} />
      </div>
    </section>
  );
}

// Export thêm EntryDetailFields để PatientHistoryModal có thể dùng lại nếu cần
export { EntryDetailFields };

