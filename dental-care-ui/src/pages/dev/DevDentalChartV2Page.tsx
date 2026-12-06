import { Link } from 'react-router-dom';
import { useState } from 'react';
import DentalChartV2 from '../../components/dental-v2/DentalChartV2';
import ToothDetailPopover from '../../components/dental/ToothDetailPopover';
import type { ToothCondition, ToothRecordResponse } from '../../api/dentalChartApi';

const INITIAL_TEETH: ToothRecordResponse[] = [
  { id: 1, toothNumber: 16, condition: 'CARIES', notes: 'Sâu răng múi nhai', recordedAt: '2026-01-01T00:00:00' },
  { id: 2, toothNumber: 24, condition: 'FILLED', notes: 'Đã trám composite', recordedAt: '2026-01-01T00:00:00' },
  { id: 3, toothNumber: 11, condition: 'CROWN', notes: 'Bọc sứ', recordedAt: '2026-01-01T00:00:00' },
  { id: 4, toothNumber: 36, condition: 'IMPLANT', notes: 'Implant titan', recordedAt: '2026-01-01T00:00:00' },
  { id: 5, toothNumber: 46, condition: 'MISSING', notes: 'Mất răng', recordedAt: '2026-01-01T00:00:00' },
];

export default function DevDentalChartV2Page() {
  const [teeth, setTeeth] = useState<ToothRecordResponse[]>(INITIAL_TEETH);
  const [activeTooth, setActiveTooth] = useState<number | null>(null);

  const handleToothClick = (toothNumber: number) => {
    setActiveTooth(toothNumber);
  };

  const handleSave = (condition: ToothCondition, notes: string) => {
    if (activeTooth === null) return;

    setTeeth((prev) => {
      const existing = prev.find((t) => t.toothNumber === activeTooth);
      if (existing) {
        return prev.map((t) =>
          t.toothNumber === activeTooth ? { ...t, condition, notes } : t
        );
      } else {
        return [...prev, {
          id: Date.now(),
          toothNumber: activeTooth,
          condition,
          notes,
          recordedAt: new Date().toISOString()
        }];
      }
    });
    setActiveTooth(null);
  };

  const activeToothData = teeth.find((t) => t.toothNumber === activeTooth);

  return (
    <div className="min-h-screen bg-neutral-50 p-4 sm:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-neutral-900 sm:text-3xl">
              Dental Chart V2 - Clinical Anatomical
            </h1>
            <p className="mt-1 text-sm text-neutral-600">
              Thiết kế overlay marker + anatomy popup, phong cách clinical diagram
            </p>
          </div>
          <Link
            to="/dev/dental-chart"
            className="rounded-lg bg-neutral-800 px-4 py-2 text-sm font-semibold text-white hover:bg-neutral-700"
          >
            ← Quay lại V1
          </Link>
        </div>

        {/* Chart */}
        <DentalChartV2
          teeth={teeth}
          activeTooth={activeTooth}
          onToothClick={handleToothClick}
        />

        {/* Tooth detail popover */}
        {activeTooth !== null && (
          <ToothDetailPopover
            toothNumber={activeTooth}
            initialCondition={activeToothData?.condition ?? 'NORMAL'}
            initialNotes={activeToothData?.notes ?? ''}
            onSave={handleSave}
            onClose={() => setActiveTooth(null)}
          />
        )}

        {/* Design notes */}
        <div className="rounded-xl border border-neutral-200 bg-white p-6">
          <h2 className="mb-4 text-lg font-semibold text-neutral-800">
            Điểm khác biệt so với V1
          </h2>
          <div className="space-y-3 text-sm text-neutral-600">
            <div className="flex gap-3">
              <span className="font-semibold text-cyan-600">✓</span>
              <p>
                <strong>Marker overlay:</strong> Icon nhỏ đè lên răng thay vì vẽ trực tiếp lên răng.
                Răng giữ nguyên hình dạng, chỉ marker thay đổi.
              </p>
            </div>
            <div className="flex gap-3">
              <span className="font-semibold text-cyan-600">✓</span>
              <p>
                <strong>Anatomy popup:</strong> Click răng ở chế độ readonly sẽ hiện popup mặt cắt
                giải phẫu với các lớp: men, ngà, tủy, nướu, xương.
              </p>
            </div>
            <div className="flex gap-3">
              <span className="font-semibold text-amber-600">⚠</span>
              <p>
                <strong>Asset 3D:</strong> Hiện đang dùng SVG placeholder. Để đạt 90%+ giống hình mẫu,
                cần thay bằng ảnh PNG/WebP render 3D cho 4 loại răng.
              </p>
            </div>
            <div className="flex gap-3">
              <span className="font-semibold text-cyan-600">✓</span>
              <p>
                <strong>Màu sắc:</strong> Dùng palette clinical (cyan accent thay vì dental xanh dương).
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
