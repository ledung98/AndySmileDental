import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { ToothCondition } from '../../api/dentalChartApi';

const CONDITIONS: { value: ToothCondition; label: string; color: string }[] = [
  { value: 'NORMAL',  label: 'Bình thường', color: 'bg-neutral-100 text-neutral-700 border-neutral-200' },
  { value: 'CARIES',  label: 'Sâu răng',    color: 'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-500/40' },
  { value: 'FILLED',  label: 'Đã trám',     color: 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40' },
  { value: 'CROWN',   label: 'Bọc sứ',      color: 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40' },
  { value: 'IMPLANT', label: 'Implant',     color: 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-500/20 dark:text-blue-300 dark:border-blue-500/40' },
  { value: 'MISSING', label: 'Mất răng',    color: 'bg-neutral-200 text-neutral-600 border-neutral-300' },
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
      className="w-64 rounded-xl border border-neutral-200 bg-surface-raised shadow-lg p-4 space-y-3"
    >
      <div className="flex items-center justify-between">
        <p className="text-sm font-bold text-neutral-800">Răng {toothNumber}</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="text-neutral-400 hover:text-neutral-600 text-lg leading-none"
        >
          ×
        </button>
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
              condition === c.value
                ? 'ring-2 ring-offset-1 ring-dental-500 ring-offset-surface-raised'
                : 'opacity-80 hover:opacity-100',
            ].join(' ')}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Ghi chú */}
      <div>
        <label className="form-label !mb-1 !text-xs dark:!text-neutral-500">Ghi chú</label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          placeholder="Ghi chú cho răng này..."
          className="form-input !py-2 !text-sm resize-none dark:!text-neutral-800 dark:!border-neutral-200"
        />
      </div>

      {/* Hành động */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => onSave(condition, notes)}
          className="btn btn-primary flex-1 !py-1.5 text-sm"
        >
          Lưu
        </button>
        <button
          type="button"
          onClick={() => onSave('NORMAL', '')}
          className="btn btn-secondary flex-1 !py-1.5 text-sm dark:!text-neutral-700 dark:!border-neutral-300 dark:hover:!text-neutral-800"
        >
          Reset
        </button>
      </div>
    </div>
  );
}

// Khoảng cách từ ô răng tới popover và lề tối thiểu với mép container (px)
const ANCHOR_GAP = 10;
const ANCHOR_EDGE = 8;

interface AnchoredProps extends Props {
  /** Container position: relative bọc DentalChart, popover định vị tuyệt đối bên trong nó */
  containerRef: RefObject<HTMLDivElement | null>;
}

/**
 * Popover bám theo ô răng đang chọn. Tìm ô qua thuộc tính data-fdi mà DentalChart gắn sẵn.
 * Ưu tiên đặt bên phải răng, hết chỗ thì lật sang trái, luôn kẹp trong container.
 */
export function AnchoredToothPopover({ containerRef, ...popoverProps }: AnchoredProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const { toothNumber } = popoverProps;

  useLayoutEffect(() => {
    const place = () => {
      const container = containerRef.current;
      const wrap = wrapRef.current;
      const cell = container?.querySelector<HTMLElement>(`[data-fdi="${toothNumber}"]`);
      if (!container || !wrap || !cell) return;

      const c = container.getBoundingClientRect();
      const t = cell.getBoundingClientRect();
      const w = wrap.offsetWidth;
      const h = wrap.offsetHeight;

      // Ngang: bên phải răng, không đủ chỗ thì lật sang trái, rồi kẹp trong container
      let left = t.right - c.left + ANCHOR_GAP;
      if (left + w > c.width - ANCHOR_EDGE) left = t.left - c.left - ANCHOR_GAP - w;
      left = Math.min(Math.max(left, ANCHOR_EDGE), Math.max(ANCHOR_EDGE, c.width - w - ANCHOR_EDGE));

      // Dọc: ngang đỉnh ô răng, kẹp để không tràn đáy container
      let top = Math.min(t.top - c.top, c.height - h - ANCHOR_EDGE);
      top = Math.max(top, ANCHOR_EDGE);

      setPos({ top, left });
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [containerRef, toothNumber]);

  return (
    <div
      ref={wrapRef}
      className="absolute z-40"
      style={{ top: pos?.top ?? 0, left: pos?.left ?? 0, visibility: pos ? 'visible' : 'hidden' }}
    >
      <ToothDetailPopover key={toothNumber} {...popoverProps} />
    </div>
  );
}
