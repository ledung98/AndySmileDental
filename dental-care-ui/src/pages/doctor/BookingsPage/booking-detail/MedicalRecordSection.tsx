import { useState } from "react";
import { type MedicalRecordResponse } from "../../../../api/medicalRecordApi";
import { SERVICE_TYPE_LABEL } from "./bookingDetailConstants";
import { EntryForm, EntryRow, EntryDetailFields } from "./MedicalRecordEntryForm";
import { MedicalRecordCreateForm } from "./MedicalRecordCreateForm";
import { MedicalRecordInfo } from "./MedicalRecordInfo";
import { clinicalValuesOf } from "./clinicalValues";
import DentalChartEditor, { type ChartMode } from "../../../../components/dental/DentalChartEditor";

// Khối phiếu khám lâm sàng: tạo mới, xem, sửa, bổ sung có lý do, sơ đồ răng và chi tiết lần khám niềng hoặc implant
export function MedicalRecordSection({
  bookingId,
  medicalRecord,
  readOnly,
  canAmend,
  showMissing,
  initialComplaint,
  chartMode,
  onChanged,
}: {
  bookingId: string;
  medicalRecord: MedicalRecordResponse | null;
  readOnly: boolean;
  canAmend: boolean;
  showMissing: boolean;
  initialComplaint?: string | null;
  chartMode: ChartMode;
  onChanged: () => Promise<void>;
}) {
  const [showEntryForm, setShowEntryForm] = useState(false);
  const [showDentalChart, setShowDentalChart] = useState(false);
  const [expandedEntry, setExpandedEntry] = useState<string | null>(null);

  // Chưa có phiếu khám: ca đang khám thì mở form ngay, ca đã khoá thì chỉ báo chưa có phiếu
  if (!medicalRecord) {
    return (
      <section className="card space-y-4" aria-labelledby="record-title">
        <div className="flex items-center gap-2 border-b border-neutral-100 pb-3">
          <h2 id="record-title" className="text-base font-medium text-neutral-800">1 · Phiếu khám</h2>
        </div>
        {readOnly ? (
          <p className="text-sm text-neutral-500">Ca khám này không có phiếu khám.</p>
        ) : (
          <MedicalRecordCreateForm
            bookingId={bookingId}
            initialComplaint={initialComplaint}
            showMissing={showMissing}
            onCreated={onChanged}
          />
        )}
      </section>
    );
  }

  const isTreatmentPlan = medicalRecord.serviceType === 1 || medicalRecord.serviceType === 2;

  return (
    <section className="card space-y-4" aria-labelledby="record-title">
      <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
        <h2 id="record-title" className="text-base font-medium text-neutral-800">1 · Phiếu khám</h2>
        <span className="badge badge-neutral">{SERVICE_TYPE_LABEL[medicalRecord.serviceType]}</span>
      </div>

      <MedicalRecordInfo
        // Dữ liệu phiếu đổi (sau khi lưu hoặc tải lại) thì dựng lại form để giá trị khớp Backend
        key={JSON.stringify(clinicalValuesOf(medicalRecord))}
        medicalRecord={medicalRecord}
        editable={!readOnly}
        amendable={canAmend}
        showMissing={showMissing}
        onChanged={onChanged}
      />

      {/* Niềng răng và implant ghi thêm thông số theo từng lần khám */}
      {isTreatmentPlan && <div className="space-y-2 pt-1">
        <h3 className="text-xs font-medium text-neutral-500 uppercase tracking-wider">
          Chi tiết theo lần khám ({medicalRecord.entries.length})
        </h3>
        {medicalRecord.entries.map((entry) => (
          <EntryRow
            key={entry.recordEntryId}
            entry={entry}
            serviceType={medicalRecord.serviceType}
            editable={!readOnly}
            expanded={expandedEntry === entry.recordEntryId}
            onToggle={() => setExpandedEntry(expandedEntry === entry.recordEntryId ? null : entry.recordEntryId)}
            onChanged={onChanged}
          />
        ))}
        {readOnly ? null : !showEntryForm ? (
          <button type="button" className="btn btn-secondary" onClick={() => setShowEntryForm(true)}>
            + Thêm thông số lần khám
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

      {!isTreatmentPlan && medicalRecord.entries.some((entry) => entry.procedureCode || entry.procedureDetail) && (
        <details className="border-t border-neutral-100 pt-3 text-sm text-neutral-600">
          <summary className="cursor-pointer">Xem chi tiết thủ thuật đã lưu trước đây</summary>
          <div className="mt-3 space-y-2">
            {medicalRecord.entries.map((entry) => (
              <EntryDetailFields key={entry.recordEntryId} entry={entry} serviceType={medicalRecord.serviceType} />
            ))}
          </div>
        </details>
      )}

      {/* Sơ đồ răng chỉ tải khi bác sĩ cần, để trang khám gọn và nhẹ hơn */}
      <div className="space-y-3 border-t border-neutral-100 pt-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-medium text-neutral-700">Sơ đồ răng</h3>
            <p className="mt-0.5 text-xs text-neutral-500">
              {chartMode === "view" ? "Hồ sơ đã khoá, chỉ xem."
                : chartMode === "amend" ? "Ca đã hoàn thành, bổ sung cần lý do."
                  : "Ghi nhận tình trạng theo số răng FDI khi cần."}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            aria-expanded={showDentalChart}
            onClick={() => setShowDentalChart((value) => !value)}
          >
            {showDentalChart ? "Ẩn sơ đồ" : "Mở sơ đồ răng"}
          </button>
        </div>
        {showDentalChart && <DentalChartEditor medicalRecordId={medicalRecord.medicalRecordId} mode={chartMode} />}
      </div>
    </section>
  );
}

// Export thêm EntryDetailFields để PatientHistoryModal có thể dùng lại nếu cần
export { EntryDetailFields };
