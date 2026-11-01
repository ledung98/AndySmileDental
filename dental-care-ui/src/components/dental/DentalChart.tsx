import { useEffect } from 'react';
import type { ToothCondition, ToothRecordResponse } from '../../api/dentalChartApi';
import ToothModel3D, { preloadAllTeethGeometries } from './ToothModel3D';

const CONDITION_THEME: Record<
  ToothCondition,
  { label: string; strokeColor: string; badge: string; ring: string }
> = {
  NORMAL: {
    label: 'Bình thường',
    strokeColor: '#C8A97E',
    badge: 'bg-slate-50 text-slate-700 border-slate-200',
    ring: 'ring-slate-300',
  },
  CARIES: {
    label: 'Sâu răng',
    strokeColor: '#E05555',
    badge: 'bg-rose-50 text-rose-700 border-rose-200',
    ring: 'ring-rose-400',
  },
  FILLED: {
    label: 'Đã trám',
    strokeColor: '#16B978',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    ring: 'ring-emerald-400',
  },
  CROWN: {
    label: 'Bọc sứ',
    strokeColor: '#D4A017',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    ring: 'ring-amber-400',
  },
  IMPLANT: {
    label: 'Implant',
    strokeColor: '#3985FF',
    badge: 'bg-blue-50 text-blue-700 border-blue-200',
    ring: 'ring-blue-400',
  },
  MISSING: {
    label: 'Mất răng',
    strokeColor: '#C7D2DF',
    badge: 'bg-slate-50 text-slate-500 border-slate-200',
    ring: 'ring-slate-300',
  },
};

const UPPER_RIGHT = [18, 17, 16, 15, 14, 13, 12, 11];
const UPPER_LEFT  = [21, 22, 23, 24, 25, 26, 27, 28];
const LOWER_RIGHT = [48, 47, 46, 45, 44, 43, 42, 41];
const LOWER_LEFT  = [31, 32, 33, 34, 35, 36, 37, 38];


interface ToothCardProps {
  num: number;
  condition: ToothCondition;
  isActive: boolean;
  isClickable: boolean;
  onClick?: () => void;
}

function ToothCard({ num, condition, isActive, isClickable, onClick }: ToothCardProps) {
  const theme = CONDITION_THEME[condition];
  const isUpper = Math.floor(num / 10) === 1 || Math.floor(num / 10) === 2;

  const badgeClass = [
    'min-w-[31px] rounded-full px-1.5 py-1 text-center',
    'text-[10px] sm:text-[11px] font-bold leading-none transition-colors',
    isActive
      ? 'bg-blue-600 text-white'
      : 'bg-slate-100 text-slate-600 group-hover:bg-blue-100 group-hover:text-blue-700',
  ].join(' ');

  return (
    <button
      type="button"
      title={`Răng ${num}: ${theme.label}`}
      aria-label={`Răng ${num}, ${theme.label}`}
      aria-pressed={isActive}
      disabled={!isClickable}
      onClick={isClickable ? onClick : undefined}
      className={[
        'group flex min-w-0 flex-col items-center justify-center gap-0.5',
        'rounded-xl px-0.5 py-1.5 outline-none',
        'transition-all duration-200',
        'focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2',
        isClickable ? 'cursor-pointer hover:-translate-y-1 hover:bg-blue-50/60' : 'cursor-default',
        isActive ? `bg-blue-50 ring-2 ${theme.ring} ring-offset-1 shadow-sm` : '',
        condition === 'MISSING' ? 'opacity-70' : '',
      ].join(' ')}
    >
      {isUpper && <span className={badgeClass + ' mb-0.5'}>{num}</span>}

      <ToothModel3D
        toothNumber={num}
        condition={condition}
        isActive={isActive}
      />

      {!isUpper && <span className={badgeClass + ' mt-0.5'}>{num}</span>}
    </button>
  );
}

interface Props {
  teeth: ToothRecordResponse[];
  onToothClick?: (toothNumber: number) => void;
  readonly?: boolean;
  activeTooth?: number | null;
}

export default function DentalChart({ teeth, onToothClick, readonly = false, activeTooth = null }: Props) {
  // Preload song song toan bo 32 file glb ngay khi chart mount, thay vi de tung rang
  // tu bat dau tai rieng le khi den luot render cua no — giup hinh 3D hien day du nhanh hon.
  useEffect(() => {
    preloadAllTeethGeometries();
  }, []);

  const conditionMap = new Map<number, ToothCondition>(
    teeth.map((t) => [t.toothNumber, t.condition])
  );
  const getCondition = (num: number): ToothCondition => conditionMap.get(num) ?? 'NORMAL';

  const renderRow = (numbers: number[]) => (
    <div className="grid grid-cols-8 items-start gap-0.5 sm:gap-1">
      {numbers.map((num) => (
        <ToothCard
          key={num}
          num={num}
          condition={getCondition(num)}
          isActive={activeTooth === num}
          isClickable={!readonly}
          onClick={() => onToothClick?.(num)}
        />
      ))}
    </div>
  );

  const renderJawTitle = (title: string) => (
    <div className="mb-4 flex items-center justify-center gap-3">
      <span className="h-px w-8 sm:w-16 bg-slate-200" />
      <h3 className="whitespace-nowrap text-[11px] sm:text-sm font-bold uppercase tracking-wide text-teal-700">
        {title}
      </h3>
      <span className="h-px w-8 sm:w-16 bg-slate-200" />
    </div>
  );

  const renderSideLabel = (right: string, left: string) => (
    <div className="mt-2 grid grid-cols-2 gap-2 text-center text-[10px] sm:text-xs font-semibold text-slate-400">
      <span>{right}</span>
      <span>{left}</span>
    </div>
  );

  return (
    <section className="w-full rounded-2xl border border-blue-100 bg-white p-3 shadow-sm sm:p-5 lg:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-800 sm:text-lg">Sơ đồ răng</h2>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Nhấn vào một chiếc răng để xem hoặc cập nhật tình trạng.
          </p>
        </div>
        <div className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
          {teeth.filter((t) => t.condition !== 'NORMAL').length} răng có ghi nhận
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-gradient-to-b from-white to-slate-50/50 p-2 sm:p-5">
        <div className="mx-auto max-w-5xl">
          {renderJawTitle('Hàm trên (Maxilla)')}
          <div className="grid grid-cols-2 gap-2 sm:gap-5">
            <div className="min-w-0 border-r border-blue-100 pr-1 sm:pr-4">{renderRow(UPPER_RIGHT)}</div>
            <div className="min-w-0 pl-1 sm:pl-4">{renderRow(UPPER_LEFT)}</div>
          </div>
          {renderSideLabel('Phải', 'Trái')}

          <div className="relative my-6 flex items-center justify-center">
            <div className="w-full border-t border-dashed border-blue-200" />
            <span className="absolute whitespace-nowrap bg-white px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">
              Đường giữa
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:gap-5">
            <div className="min-w-0 border-r border-blue-100 pr-1 sm:pr-4">{renderRow(LOWER_RIGHT)}</div>
            <div className="min-w-0 pl-1 sm:pl-4">{renderRow(LOWER_LEFT)}</div>
          </div>
          {renderSideLabel('Phải', 'Trái')}
          <div className="mt-6">{renderJawTitle('Hàm dưới (Mandible)')}</div>
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-slate-100 bg-white p-3 sm:p-4">
        <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
          Chú giải tình trạng răng
        </h3>
        <div className="flex flex-wrap justify-center gap-2">
          {(Object.entries(CONDITION_THEME) as [ToothCondition, (typeof CONDITION_THEME)[ToothCondition]][]).map(
            ([key, item]) => (
              <div
                key={key}
                className={[
                  'inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-medium',
                  item.badge,
                ].join(' ')}
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white"
                  style={{ backgroundColor: item.strokeColor }}
                />
                {item.label}
              </div>
            )
          )}
        </div>
      </div>
    </section>
  );
}
