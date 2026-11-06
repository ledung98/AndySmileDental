// Editor sơ đồ răng: wrap DentalChart + ToothDetailPopover, quản lý state local, lưu qua API
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  getDoctorDentalChart,
  saveDentalChart,
  type ToothCondition,
  type ToothEntry,
  type ToothRecordResponse,
} from '../../api/dentalChartApi';
import DentalChart from './DentalChart';
import ToothDetailPopover from './ToothDetailPopover';

/* State local của từng răng trong editor */
interface ToothState {
  condition: ToothCondition;
  notes: string;
}

interface Props {
  medicalRecordId: string;
}

export default function DentalChartEditor({ medicalRecordId }: Props) {
  const [toothMap, setToothMap]       = useState<Map<number, ToothState>>(new Map());
  const [activeTooth, setActiveTooth] = useState<number | null>(null);
  const [saving, setSaving]           = useState(false);

  /* Ref dùng để tính vị trí popover tương đối với container chart */
  const containerRef = useRef<HTMLDivElement>(null);

  /* Load sơ đồ cũ khi mount */
  useEffect(() => {
    const load = async () => {
      try {
        const chart = await getDoctorDentalChart(medicalRecordId);
        const map = new Map<number, ToothState>();
        chart.teeth.forEach((t) => {
          map.set(t.toothNumber, { condition: t.condition, notes: t.notes ?? '' });
        });
        setToothMap(map);
      } catch {
        // Chưa có sơ đồ (404) — bắt đầu với map rỗng, không toast lỗi
      }
    };
    load();
  }, [medicalRecordId]);

  /* Chuyển map sang list ToothRecordResponse để truyền xuống DentalChart */
  const toothList: ToothRecordResponse[] = Array.from(toothMap.entries()).map(
    ([num, state]) => ({
      id: 0,
      toothNumber: num,
      condition: state.condition,
      notes: state.notes,
      recordedAt: '',
    })
  );

  const handleToothClick = (toothNumber: number) => {
    /* Toggle: click lại răng đang active thì đóng popover */
    setActiveTooth((prev) => (prev === toothNumber ? null : toothNumber));
  };

  const handleSaveTooth = (condition: ToothCondition, notes: string) => {
    if (activeTooth === null) return;
    setToothMap((prev) => {
      const next = new Map(prev);
      if (condition === 'NORMAL' && !notes) {
        next.delete(activeTooth);
      } else {
        next.set(activeTooth, { condition, notes });
      }
      return next;
    });
    setActiveTooth(null);
  };

  const handleSaveChart = async () => {
    setSaving(true);
    try {
      const teeth: ToothEntry[] = Array.from(toothMap.entries()).map(([num, state]) => ({
        toothNumber: num,
        condition: state.condition,
        notes: state.notes || undefined,
      }));
      await saveDentalChart(medicalRecordId, teeth);
      toast.success('Đã lưu sơ đồ răng');
    } catch {
      toast.error('Lưu sơ đồ thất bại, vui lòng thử lại');
    } finally {
      setSaving(false);
    }
  };

  const recordedCount = toothMap.size;

  const activeState = activeTooth !== null
    ? (toothMap.get(activeTooth) ?? { condition: 'NORMAL' as ToothCondition, notes: '' })
    : null;

  return (
    <div className="space-y-4">
      {/* Header: counter + nút lưu */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-neutral-500">
          Đã ghi nhận{' '}
          <span className="font-semibold text-dental-700">{recordedCount}</span>
          {' '}/ 32 răng
        </p>
        <button
          type="button"
          onClick={handleSaveChart}
          disabled={saving}
          className="btn btn-primary text-sm disabled:opacity-50"
        >
          {saving ? 'Đang lưu...' : 'Lưu sơ đồ'}
        </button>
      </div>

      {/* Hướng dẫn nhanh */}
      <p className="text-xs text-neutral-400">
        Nhấp vào hình răng để ghi nhận tình trạng và ghi chú.
      </p>

      {/* Khu vực chart + popover — relative để popover định vị bên trong */}
      <div ref={containerRef} className="relative">
        <DentalChart
          teeth={toothList}
          onToothClick={handleToothClick}
          readonly={false}
          activeTooth={activeTooth}
          useImageAsset
        />

        {/* Popover hiện ngay phía trên/dưới chart, căn giữa */}
        {activeTooth !== null && activeState !== null && (
          <div className="absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full z-40">
            <ToothDetailPopover
              toothNumber={activeTooth}
              initialCondition={activeState.condition}
              initialNotes={activeState.notes}
              onSave={handleSaveTooth}
              onClose={() => setActiveTooth(null)}
            />
          </div>
        )}
      </div>
    </div>
  );
}
