import { useEffect, useRef, useState } from 'react';
import type { ToothCondition } from '../../api/dentalChartApi';

const CONDITIONS: { value: ToothCondition; label: string; color: string }[] = [
  { value: 'NORMAL',  label: 'Bình thường', color: 'bg-slate-100 text-slate-700 border-slate-200' },
  { value: 'CARIES',  label: 'Sâu răng',    color: 'bg-rose-100 text-rose-700 border-rose-200' },
  { value: 'FILLED',  label: 'Đã trám',     color: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
  { value: 'CROWN',   label: 'Bọc sứ',      color: 'bg-amber-100 text-amber-700 border-amber-200' },
  { value: 'IMPLANT', label: 'Implant',     color: 'bg-blue-100 text-blue-700 border-blue-200' },
  { value: 'MISSING', label: 'Mất răng',    color: 'bg-slate-200 text-slate-500 border-slate-300' },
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
  const [notes, setNotes]         = useState(initialNotes);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  return (
    <div
      ref={ref}
      className="w-64 rounded-xl border border-slate-200 bg-white shadow-lg p-4 space-y-3"
    >
      <div className="flex items-center justify-between">
        <p className="text-sm font-bold text-slate-800">Răng {toothNumber}</p>
        <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600 text-lg leading-none">×</button>
      </div>

      {/* Chọn condition dạng badge button */}
      <div className="grid grid-cols-2 gap-1.5">
        {CONDITIONS.map((c) => (
          <button
            key={c.value}
            type="button"
            onClick={() => setCondition(c.value)}
            className={[
              'rounded-lg border px-2 py-1.5 text-xs font-semibold transition-all',
              c.color,
              condition === c.value ? 'ring-2 ring-offset-1 ring-teal-500' : 'opacity-70 hover:opacity-100',
            ].join(' ')}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Ghi chú */}
      <div>
        <label className="text-xs text-slate-500 mb-1 block">Ghi chú</label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          placeholder="Ghi chú cho răng này..."
          className="input-field w-full text-sm resize-none"
        />
      </div>

      {/* Hành động */}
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
          Reset
        </button>
      </div>
    </div>
  );
}
