// Editor sơ đồ răng: wrap DentalChart + ToothDetailPopover, lưu ngay khi bác sĩ bấm Lưu trên từng răng
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  getDoctorDentalChart,
  saveDentalChart,
  type ToothCondition,
  type ToothEntry,
  type ToothRecordResponse,
} from '../../api/dentalChartApi';
import { getCommandErrorMessage } from '../../utils/errorUtils';
import DentalChart from './DentalChart';
import { AnchoredToothPopover } from './ToothDetailPopover';

/* State local của từng răng trong editor */
interface ToothState {
  condition: ToothCondition;
  notes: string;
}

/*
 * edit: ca đang khám, sửa tự do.
 * amend: ca đã hoàn thành chuyên môn trong hôm nay, phải nhập lý do bổ sung.
 * view: hồ sơ đã khoá, chỉ xem.
 */
export type ChartMode = 'edit' | 'amend' | 'view';

interface Props {
  medicalRecordId: string;
  mode?: ChartMode;
}

export default function DentalChartEditor({ medicalRecordId, mode = 'edit' }: Props) {
  const [toothMap, setToothMap]       = useState<Map<number, ToothState>>(new Map());
  const [activeTooth, setActiveTooth] = useState<number | null>(null);
  const [saving, setSaving]           = useState(false);
  const [savedAt, setSavedAt]         = useState<string | null>(null);
  const [reason, setReason]           = useState('');
  const [reasonError, setReasonError] = useState(false);
  const reasonRef = useRef<HTMLInputElement>(null);

  /* Ref dùng để tính vị trí popover tương đối với container chart */
  const containerRef = useRef<HTMLDivElement>(null);
  const readonly = mode === 'view';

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
        // Chưa có sơ đồ (404): bắt đầu với map rỗng, không báo lỗi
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
    if (readonly) return;
    /* Toggle: click lại răng đang active thì đóng popover */
    setActiveTooth((prev) => (prev === toothNumber ? null : toothNumber));
  };

  /* Lưu một răng: cập nhật local rồi gửi cả sơ đồ lên server ngay, lỗi thì trả lại trạng thái cũ */
  const handleSaveTooth = async (condition: ToothCondition, notes: string) => {
    if (activeTooth === null || saving) return;
    if (mode === 'amend' && !reason.trim()) {
      setReasonError(true);
      reasonRef.current?.focus();
      return;
    }
    const previous = toothMap;
    const next = new Map(previous);
    if (condition === 'NORMAL' && !notes) next.delete(activeTooth);
    else next.set(activeTooth, { condition, notes });
    setToothMap(next);
    setActiveTooth(null);
    setSaving(true);
    try {
      const teeth: ToothEntry[] = Array.from(next.entries()).map(([num, state]) => ({
        toothNumber: num,
        condition: state.condition,
        notes: state.notes || undefined,
      }));
      await saveDentalChart(medicalRecordId, teeth, mode === 'amend' ? reason.trim() : undefined);
      setSavedAt(new Date().toTimeString().slice(0, 5));
    } catch (error) {
      setToothMap(previous);
      toast.error(getCommandErrorMessage(error, 'Chưa lưu được sơ đồ răng, vui lòng thử lại'));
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-neutral-500">
          Đã ghi nhận <span className="font-semibold text-dental-700">{recordedCount}</span> / 32 răng
        </p>
        <p className="text-xs text-neutral-400" aria-live="polite">
          {saving ? 'Đang lưu...' : savedAt ? `Đã lưu lúc ${savedAt}` : readonly ? 'Chỉ xem' : 'Bấm vào răng để ghi nhận, lưu ngay khi bấm Lưu'}
        </p>
      </div>

      {mode === 'amend' && (
        <div className="rounded-xl border border-neutral-200 bg-surface-subtle p-3">
          <label className="form-label" htmlFor={`chart-reason-${medicalRecordId}`}>
            Lý do bổ sung <span className="text-red-500">*</span>
          </label>
          <input
            id={`chart-reason-${medicalRecordId}`}
            ref={reasonRef}
            className="form-input"
            value={reason}
            aria-invalid={reasonError}
            aria-describedby={`chart-reason-hint-${medicalRecordId}`}
            onChange={(e) => { setReason(e.target.value); if (reasonError) setReasonError(false); }}
            placeholder="Ví dụ: Ghi thêm răng 26 sau khi xem lại phim"
          />
          <p id={`chart-reason-hint-${medicalRecordId}`} className={`mt-1 text-xs ${reasonError ? 'text-red-600' : 'text-neutral-500'}`}>
            {reasonError ? 'Nhập lý do trước khi lưu thay đổi.' : 'Lý do và thời điểm được lưu vào lịch sử bổ sung hồ sơ.'}
          </p>
        </div>
      )}

      {/* Khu vực chart + popover, relative để popover định vị bên trong */}
      <div ref={containerRef} className="relative">
        <DentalChart
          teeth={toothList}
          onToothClick={handleToothClick}
          readonly={readonly}
          activeTooth={activeTooth}
          useImageAsset
        />

        {/* Popover bám theo ô răng đang chọn: ưu tiên bên phải, hết chỗ thì lật sang trái */}
        {activeTooth !== null && activeState !== null && (
          <AnchoredToothPopover
            containerRef={containerRef}
            toothNumber={activeTooth}
            initialCondition={activeState.condition}
            initialNotes={activeState.notes}
            onSave={handleSaveTooth}
            onClose={() => setActiveTooth(null)}
          />
        )}
      </div>
    </div>
  );
}
