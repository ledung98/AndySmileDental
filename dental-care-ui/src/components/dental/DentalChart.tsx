import type { ToothCondition, ToothRecordResponse } from '../../api/dentalChartApi';

type ToothType = 'incisor' | 'canine' | 'premolar' | 'molar';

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

function getToothType(num: number): ToothType {
  const p = num % 10;
  if (p >= 6) return 'molar';
  if (p >= 4) return 'premolar';
  if (p === 3) return 'canine';
  return 'incisor';
}

// Mỗi loại răng trả về: crown (thân), roots (mảng chân), highlight (vệt sáng trên thân)
function getToothPaths(type: ToothType) {
  switch (type) {
    case 'molar':
      return {
        // Thân rộng, 4 múi, cổ răng thắt nhẹ
        crown:
          'M7 19 C5 13 7 7 13 6 C17 2 22 2 24 4 C26 2 31 2 35 6 C41 7 43 13 41 19 L39 30 C37 34 31 36 24 36 C17 36 11 34 9 30 Z',
        roots: [
          // Chân gần (mesial) - nghiêng nhẹ sang trái
          'M10 30 C8 38 8 48 11 58 C12 63 16 63 18 58 L20 34 Z',
          // Chân giữa (middle) - thẳng
          'M21 34 C21 44 22 54 23 62 C24 66 27 65 28 61 L28 34 Z',
          // Chân xa (distal) - nghiêng nhẹ sang phải
          'M36 30 C39 38 39 48 36 58 C35 63 31 62 30 57 L28 34 Z',
        ],
        highlight: 'M13 10 C16 6 22 6 26 9',
      };

    case 'premolar':
      return {
        // Thân nhỏ hơn molar, 2 múi
        crown:
          'M11 18 C9 12 11 6 17 5 C21 2 27 2 31 5 C37 6 39 12 37 18 L35 30 C33 34 15 34 13 30 Z',
        roots: [
          // Chân gần
          'M15 29 C13 38 14 49 17 59 C18 63 22 62 23 57 L24 32 Z',
          // Chân xa
          'M33 29 C36 38 35 49 32 59 C31 63 27 62 25 57 L24 32 Z',
        ],
        highlight: 'M15 9 C18 5 24 5 28 8',
      };

    case 'canine':
      return {
        // Thân có đỉnh nhọn đặc trưng
        crown:
          'M13 19 C10 13 13 7 19 6 L24 2 L29 6 C35 7 38 13 35 19 L33 28 C31 33 17 33 15 28 Z',
        roots: [
          // Chân dài nhất, đơn, thuôn nhọn
          'M16 27 C14 38 17 51 21 63 C22 67 26 66 27 61 L28 27 Z',
        ],
        highlight: 'M16 10 C19 5 24 4 28 7',
      };

    default: // incisor
      return {
        // Thân dẹt, 2 góc bo tròn, rìa cắn phẳng
        crown:
          'M14 17 C11 12 13 6 18 5 L24 7 L30 5 C35 6 37 12 34 17 L33 28 C31 32 17 32 15 28 Z',
        roots: [
          // Chân gần
          'M16 27 C14 37 16 48 19 59 C20 63 23 62 24 57 L25 29 Z',
          // Chân xa - hơi tách nhẹ
          'M32 27 C35 37 33 48 30 59 C29 63 26 62 24 57 L23 29 Z',
        ],
        highlight: 'M17 9 C20 5 24 5 28 8',
      };
  }
}

function ToothIllustration({
  num,
  condition,
}: {
  num: number;
  condition: ToothCondition;
}) {
  const type = getToothType(num);
  // Hàm trên (1x, 2x): rotate-180 để chân chỉa lên, thân xuống
  // Hàm dưới (3x, 4x): giữ nguyên theo SVG gốc
  const isUpper = Math.floor(num / 10) === 1 || Math.floor(num / 10) === 2;
  const theme = CONDITION_THEME[condition];
  const paths = getToothPaths(type);

  // ID gradient unique theo số răng để tránh conflict khi nhiều chart cùng render
  const gIdBase    = `tc-base-${num}`;
  const gIdRoot    = `tc-root-${num}`;
  const gIdCrown   = `tc-gold-${num}`;
  const gIdImplant = `tc-impl-${num}`;

  const isMissing = condition === 'MISSING';

  return (
    <svg
      viewBox="0 0 48 70"
      className={[
        'h-[54px] w-[38px] sm:h-[64px] sm:w-[43px]',
        'transition-transform duration-200',
        isUpper ? 'rotate-180' : '',
        isMissing ? 'opacity-40' : '',
      ].join(' ')}
      fill="none"
      role="img"
      aria-label={`Răng ${num} - ${theme.label}`}
    >
      <defs>
        {/* Gradient thân răng: trắng sáng -> trắng ngà nhẹ, không vàng */}
        <linearGradient id={gIdBase} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0%"   stopColor="#FFFFFF" />
          <stop offset="60%"  stopColor="#F8F3EA" />
          <stop offset="100%" stopColor="#EDE0C8" />
        </linearGradient>

        {/* Gradient chân răng: trắng ngà -> xám nhạt */}
        <linearGradient id={gIdRoot} x1="0.3" y1="0" x2="0.7" y2="1">
          <stop offset="0%"   stopColor="#EDE0C8" />
          <stop offset="100%" stopColor="#D4BFA0" />
        </linearGradient>

        {/* Gradient bọc sứ vàng kim */}
        <linearGradient id={gIdCrown} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%"   stopColor="#FFE066" />
          <stop offset="50%"  stopColor="#D4A017" />
          <stop offset="100%" stopColor="#A97C00" />
        </linearGradient>

        {/* Gradient implant titanium */}
        <linearGradient id={gIdImplant} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%"   stopColor="#C8D8F0" />
          <stop offset="100%" stopColor="#6A9FD8" />
        </linearGradient>
      </defs>

      {/* Chân răng */}
      {paths.roots.map((path, i) => (
        <path
          key={i}
          d={path}
          fill={`url(#${gIdRoot})`}
          stroke="#C8B89A"
          strokeWidth="1.2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      ))}

      {/* Thân răng — base layer */}
      {condition === 'CROWN' ? (
        // Bọc sứ: render thân với gradient vàng kim
        <path
          d={paths.crown}
          fill={`url(#${gIdCrown})`}
          stroke="#A97C00"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      ) : condition === 'IMPLANT' ? (
        // Implant: thân răng nhạt màu, phần post ở chân
        <path
          d={paths.crown}
          fill="#EEF4FF"
          stroke="#3985FF"
          strokeWidth="1.5"
          strokeLinejoin="round"
          opacity="0.6"
        />
      ) : (
        <path
          d={paths.crown}
          fill={`url(#${gIdBase})`}
          stroke={isMissing ? '#C7D2DF' : '#B8A898'}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      )}

      {/* Highlight vệt sáng trên thân tạo cảm giác bóng 3D */}
      {!isMissing && condition !== 'IMPLANT' && (
        <path
          d={paths.highlight}
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.85"
        />
      )}

      {/* Cổ răng — đường thắt nhẹ giữa thân và chân */}
      {!isMissing && (
        <path
          d={
            type === 'molar'
              ? 'M9 32 Q24 35 39 32'
              : type === 'premolar'
              ? 'M13 31 Q24 34 35 31'
              : type === 'canine'
              ? 'M15 29 Q24 32 33 29'
              : 'M15 29 Q24 31 33 29'
          }
          stroke="#B8A898"
          strokeWidth="0.8"
          strokeLinecap="round"
          opacity="0.5"
        />
      )}

      {/* Overlay condition */}

      {condition === 'CARIES' && (
        // Lỗ sâu răng: đốm tối trên mặt nhai thân răng
        <>
          <ellipse
            cx="27" cy="18" rx="5.5" ry="4.5"
            fill="#8B2020" opacity="0.75"
          />
          <ellipse
            cx="26" cy="17" rx="2.5" ry="2"
            fill="#C0392B" opacity="0.9"
          />
          <ellipse
            cx="25.5" cy="16.5" rx="1" ry="0.8"
            fill="#FF8080" opacity="0.6"
          />
        </>
      )}

      {condition === 'FILLED' && (
        // Miếng trám: hình composite màu xanh lá trên mặt nhai
        <path
          d="M17 17 Q24 13 31 17 L30 23 Q24 27 18 23 Z"
          fill="#2ECC71"
          stroke="#16A34A"
          strokeWidth="1"
          opacity="0.88"
        />
      )}

      {condition === 'IMPLANT' && (
        // Trụ implant titanium ở vùng chân răng
        <>
          <rect
            x="20" y="35" width="8" height="14" rx="2"
            fill={`url(#${gIdImplant})`}
            stroke="#3985FF"
            strokeWidth="1.2"
          />
          {/* Khía ren trụ implant */}
          <line x1="20" y1="39" x2="28" y2="39" stroke="#3985FF" strokeWidth="0.8" opacity="0.6" />
          <line x1="20" y1="42" x2="28" y2="42" stroke="#3985FF" strokeWidth="0.8" opacity="0.6" />
          <line x1="20" y1="45" x2="28" y2="45" stroke="#3985FF" strokeWidth="0.8" opacity="0.6" />
          {/* Đầu nhọn trụ */}
          <path d="M20 49 L24 54 L28 49 Z" fill={`url(#${gIdImplant})`} stroke="#3985FF" strokeWidth="1" />
        </>
      )}

      {condition === 'MISSING' && (
        // Dấu X nét đứt
        <>
          <line x1="16" y1="12" x2="32" y2="26" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" strokeDasharray="3 2" />
          <line x1="32" y1="12" x2="16" y2="26" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" strokeDasharray="3 2" />
        </>
      )}
    </svg>
  );
}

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
      {/* Hàm trên: badge số nằm trên SVG (phía tiếp giáp đường giữa) */}
      {isUpper && <span className={badgeClass + ' mb-0.5'}>{num}</span>}

      <ToothIllustration num={num} condition={condition} />

      {/* Hàm dưới: badge số nằm dưới SVG */}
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
