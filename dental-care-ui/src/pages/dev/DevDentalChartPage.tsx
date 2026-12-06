// Dev-only page — test DentalChart với mock data, bypass auth
// Accessible qua route /dev/dental-chart khi import.meta.env.DEV = true
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import DentalChart from '../../components/dental/DentalChart';
import { AnchoredToothPopover } from '../../components/dental/ToothDetailPopover';
import type { ToothCondition, ToothRecordResponse } from '../../api/dentalChartApi';

const INITIAL_TEETH: ToothRecordResponse[] = [
  { id: 1, toothNumber: 12, condition: 'CARIES',  notes: 'Sâu nhẹ',    recordedAt: '2026-01-01T00:00:00' },
  { id: 2, toothNumber: 13, condition: 'FILLED',  notes: 'Đã trám GIC', recordedAt: '2026-01-01T00:00:00' },
  { id: 3, toothNumber: 14, condition: 'CROWN',   notes: 'Sứ Zirconia', recordedAt: '2026-01-01T00:00:00' },
  { id: 4, toothNumber: 16, condition: 'IMPLANT', notes: 'Implant 2024',recordedAt: '2026-01-01T00:00:00' },
  { id: 5, toothNumber: 18, condition: 'MISSING', notes: 'Đã nhổ',      recordedAt: '2026-01-01T00:00:00' },
  { id: 6, toothNumber: 36, condition: 'CARIES',  notes: 'Sâu nặng',   recordedAt: '2026-01-01T00:00:00' },
  { id: 7, toothNumber: 46, condition: 'FILLED',  notes: '',            recordedAt: '2026-01-01T00:00:00' },
  { id: 8, toothNumber: 48, condition: 'MISSING', notes: 'Răng khôn',   recordedAt: '2026-01-01T00:00:00' },
];

export default function DevDentalChartPage() {
  const [teeth, setTeeth] = useState<ToothRecordResponse[]>(INITIAL_TEETH);
  const [activeTooth, setActiveTooth] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleToothClick = (n: number) => {
    setActiveTooth((prev) => (prev === n ? null : n));
  };

  const handleSave = (condition: ToothCondition, notes: string) => {
    if (activeTooth === null) return;
    setTeeth((prev) => {
      const existing = prev.find((t) => t.toothNumber === activeTooth);
      if (condition === 'NORMAL' && !notes) {
        return prev.filter((t) => t.toothNumber !== activeTooth);
      }
      if (existing) {
        return prev.map((t) => t.toothNumber === activeTooth ? { ...t, condition, notes } : t);
      }
      return [...prev, { id: Date.now(), toothNumber: activeTooth, condition, notes, recordedAt: new Date().toISOString() }];
    });
    setActiveTooth(null);
  };

  const activeRecord = activeTooth !== null
    ? teeth.find((t) => t.toothNumber === activeTooth)
    : null;

  return (
    <div className="min-h-screen bg-slate-100 p-4 sm:p-8">
      <div className="mx-auto max-w-5xl space-y-4">

        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3 flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-amber-700">DEV MODE — Dental Chart Test</p>
            <p className="text-xs text-amber-600 mt-0.5">Click vào răng để chỉnh condition. Không lưu API.</p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/dev/dental-chart-v2"
              className="text-xs font-semibold text-cyan-700 border border-cyan-300 bg-cyan-50 rounded-lg px-3 py-1.5 hover:bg-cyan-100 transition-colors"
            >
              Xem V2 Clinical →
            </Link>
            <button
              type="button"
              onClick={() => setTeeth(INITIAL_TEETH)}
              className="text-xs font-semibold text-amber-700 border border-amber-300 rounded-lg px-3 py-1.5 hover:bg-amber-100 transition-colors"
            >
              Reset mock
            </button>
          </div>
        </div>

        <div ref={containerRef} className="relative">
          <DentalChart
            teeth={teeth}
            onToothClick={handleToothClick}
            readonly={false}
            activeTooth={activeTooth}
          />

          {activeTooth !== null && (
            <AnchoredToothPopover
              containerRef={containerRef}
              toothNumber={activeTooth}
              initialCondition={activeRecord?.condition ?? 'NORMAL'}
              initialNotes={activeRecord?.notes ?? ''}
              onSave={handleSave}
              onClose={() => setActiveTooth(null)}
            />
          )}
        </div>

      </div>
    </div>
  );
}
