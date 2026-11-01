import { useEffect, useRef, useState } from 'react';
import type { ToothCondition } from '../../api/dentalChartApi';
import Tooth3DViewer from './Tooth3DViewer';

const CONDITIONS: { value: ToothCondition; label: string }[] = [
  { value: 'NORMAL',  label: 'Bình thường' },
  { value: 'CARIES',  label: 'Sâu răng' },
  { value: 'FILLED',  label: 'Đã trám' },
  { value: 'CROWN',   label: 'Bọc sứ' },
  { value: 'IMPLANT', label: 'Implant' },
  { value: 'MISSING', label: 'Mất răng' },
];

interface Props {
  toothNumber: number;
  initialCondition: ToothCondition;
  initialNotes: string;
  onSave: (condition: ToothCondition, notes: string) => void;
  onClose: () => void;
}

export default function ToothDetailPopover({
  toothNumber,
  initialCondition,
  initialNotes,
  onSave,
  onClose,
}: Props) {
  const [condition, setCondition] = useState<ToothCondition>(initialCondition);
  const [notes, setNotes] = useState(initialNotes);
  const ref = useRef<HTMLDivElement>(null);

  /* Dong popover khi click ra ngoai */
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  return (
    <div
      ref={ref}
      className="absolute z-30 w-72 rounded-xl border border-neutral-200 bg-surface-raised shadow-overlay p-4 space-y-3"
    >
      <p className="text-sm font-semibold text-neutral-800">Răng {toothNumber}</p>

      {/* Hien thi mo hinh 3D rang, cho phep xoay bang chuot */}
      <div className="flex justify-center">
        <Tooth3DViewer toothNumber={toothNumber} />
      </div>

      {/* Dropdown tinh trang */}
      <div>
        <label className="text-xs text-neutral-500 mb-1 block">Tình trạng</label>
        <select
          value={condition}
          onChange={(e) => setCondition(e.target.value as ToothCondition)}
          className="input-field w-full text-sm"
        >
          {CONDITIONS.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
      </div>

      {/* Ghi chu */}
      <div>
        <label className="text-xs text-neutral-500 mb-1 block">Ghi chú</label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          placeholder="Ghi chú cho răng này..."
          className="input-field w-full text-sm resize-none"
        />
      </div>

      {/* Nut hanh dong */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => onSave(condition, notes)}
          className="btn-primary flex-1 text-sm"
        >
          Lưu
        </button>
        <button
          type="button"
          onClick={() => onSave('NORMAL', '')}
          className="btn-outline flex-1 text-sm"
        >
          Đặt về Normal
        </button>
      </div>
    </div>
  );
}
