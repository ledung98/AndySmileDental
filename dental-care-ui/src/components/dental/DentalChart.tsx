/**
 * DentalChart.tsx
 * SVG 32 răng FDI, layout 2 hàng thẳng. Mỗi răng thay đổi hình ảnh theo condition.
 *
 * Hàng trên: 18 17 16 15 14 13 12 11 | 21 22 23 24 25 26 27 28
 * Hàng dưới: 48 47 46 45 44 43 42 41 | 31 32 33 34 35 36 37 38
 *
 * Overlay path CARIES/FILLED/CROWN extract trực tiếp từ 11.svg (repo React-Advanced-Odontogram).
 * Không tự vẽ tọa độ — dùng path gốc, tô màu flat thay gradient.
 */
import type { ToothCondition, ToothRecordResponse } from '../../api/dentalChartApi';
import type { OcclusalData } from '../../data/toothPaths';
import { TOOTH_PATHS, TOOTH_TRANSFORM } from '../../data/toothPaths';

const CONDITION_META: Record<ToothCondition, { label: string; color: string }> = {
  NORMAL:  { label: 'Bình thường', color: '#e2e8f0' },
  CARIES:  { label: 'Sâu răng',    color: '#fca5a5' },
  FILLED:  { label: 'Đã trám',     color: '#6ee7b7' },
  CROWN:   { label: 'Bọc sứ',      color: '#fcd34d' },
  IMPLANT: { label: 'Implant',     color: '#93c5fd' },
  MISSING: { label: 'Mất răng',    color: '#94a3b8' },
};

// Overlay CARIES — extract từ group #caries trong 11.svg.
// Gồm 4 surface: buccal (mặt ngoài), mesial (mặt gần), distal (mặt xa), occlusal (mặt nhai/rìa cắn).
// Mỗi surface có path chính tạo hình tổn thương màu tối.
const CARIES_PATHS = [
  // caries-buccal: mặt ngoài thân răng, vùng giữa
  'M15.6,51.9c1.1,1.1,2.9,1.6,4.6,1.7,2.7.2,4.6-1.1,6-3.1.5-.7.9-1.3.9-2.1-.8-4.2-12.1-3.1-13.6-1.4-.9,1.3,1.3,3.8,2.1,4.8h.1-.1Z',
  // mesial-shape: mặt gần (cạnh phải hàm)
  'M27.1,38.2c-3.8-.4-3.9,11.5-2.3,13.3,1.5,3.2,5.8,3.2,6.7-.5.8-2.9-1.6-11.5-4.3-12.8h-.1Z',
  // distal-shape: mặt xa (cạnh trái hàm)
  'M9.3,55.9c2.3,0,4-4.7,4.7-7,1.2-3.3,1.5-7.5-2-7.5-4.4.3-6.7,13.1-2.8,14.5h.1Z',
  // occlusal-shape: mặt nhai/rìa cắn, vùng đầu răng
  'M11.5,60.4c.5,3.4,6.3,3.9,9.6,3.7,2.9,0,6.9,0,8.4-2.7,2.1-5.1-5.5-8-10.3-7.7-3.4.2-7.3,3.5-7.7,6.6h0Z',
];

// Overlay FILLED — extract từ group #composite trong 11.svg.
// Dùng composite làm đại diện chung cho condition FILLED.
// Gồm 4 surface tương tự caries nhưng path hơi lệch tọa độ nhỏ so với caries.
const FILLED_PATHS = [
  // filling-composite-occlusal: mặt nhai
  'M11.5,60c.5,3.4,6.3,3.9,9.6,3.7,2.9,0,6.9,0,8.4-2.7,2.1-5.1-5.5-8-10.3-7.7-3.4.2-7.3,3.5-7.7,6.6h0Z',
  // filling-composite-buccal: mặt ngoài
  'M19,51.8c2,0,2.7-3,3.1-4.6.5-2.5-3.6-2-4.8-1-2,1.4-.8,5.3,1.6,5.6h.2-.1Z',
  // filling-composite-mesial: mặt gần
  'M26.5,36.9c-3.8-.4-3.9,11.5-2.3,13.3,1.5,3.2,5.8,3.2,6.7-.5.8-2.9-1.6-11.5-4.3-12.8h-.1Z',
  // filling-composite-distal: mặt xa
  'M10.4,54c2.3,0,4-4.7,4.7-7,1.2-3.3,1.5-7.5-2-7.5-4.4.3-6.7,13.1-2.8,14.5h.1Z',
];

// Overlay CROWN — extract từ #zircon-crown trong 11.svg.
// Phủ toàn bộ phần thân răng từ y≈40 đến y≈65, đại diện cho mão sứ bọc ngoài.
const CROWN_PATH =
  'M32.3,63.4c-1.4,3.5-11.1,2.4-14.5,2.5-3.1,0-6.8.4-8.8-1.4-4.6-3.9-1.5-18.9,2.6-22.4,5-4.4,14.3-3.7,18.3,1.8,2.2,3,2.5,7.8,2.6,11.7,0,2.6.4,5.1,0,7.3,0,0-.2.5-.2.5Z';

type ToothSvgProps = {
  condition: ToothCondition;
  isActive: boolean;
  jaw: 'upper' | 'lower';
  fdi: number;
};

// Component render SVG mặt nhai — tách ra để dùng lại cho hàm trên/dưới
function OcclusalPlateSVG({
  occlusal,
  fill,
  outline,
  cssTransform,
}: {
  occlusal: OcclusalData;
  fill: string;
  outline: string;
  cssTransform: string | undefined;
}) {
  return (
    <svg
      viewBox={occlusal.viewBox}
      width="36"
      height="31"
      xmlns="http://www.w3.org/2000/svg"
      style={{ display: 'block', transformOrigin: 'center', transform: cssTransform }}
    >
      {/* Bone + gum nền */}
      <path d={occlusal.boneBase} style={{ fill: '#fdecc5' }} />
      <path d={occlusal.gumTop}    style={{ fill: '#f79f9a' }} />
      <path d={occlusal.gumBottom} style={{ fill: '#f79f9a' }} />
      {/* Nền mặt nhai */}
      <path
        d={occlusal.background}
        style={{ fill, stroke: outline, strokeMiterlimit: 10, strokeWidth: 1 }}
      />
      {/* Các múi răng */}
      {occlusal.cusps.map((d, i) => (
        <path key={i} d={d} style={{ fill, opacity: 0.7 }} />
      ))}
      {/* Đường rãnh chữ X đặc trưng */}
      {occlusal.fissures.map((d, i) => (
        <path key={i} d={d} style={{ fill: 'none', stroke: '#9f9f9f', strokeMiterlimit: 10 }} />
      ))}
    </svg>
  );
}

// Màu mặt nhai theo condition
function getOcclusalFill(condition: ToothCondition, isActive: boolean): string {
  if (isActive) return '#a9cdf7';
  switch (condition) {
    case 'CARIES':  return '#fca5a5';
    case 'FILLED':  return '#6ee7b7';
    case 'CROWN':   return '#fcd34d';
    case 'IMPLANT': return '#93c5fd';
    default:        return '#e2e8f0';
  }
}

function ToothAnatomySVG({ condition, isActive, jaw, fdi }: ToothSvgProps) {
  if (condition === 'MISSING') return <MissingSlot isUpper={jaw === 'upper'} />;

  const isImplant = condition === 'IMPLANT';

  // Màu thân răng: tất cả condition đều dùng màu răng gốc, overlay vẽ đè lên sau.
  const fillColor = isActive ? '#a9cdf7' : '#ebebeb';
  const outline   = isActive ? '#4789d2' : '#c8c9c9';

  const t = TOOTH_TRANSFORM[fdi];
  const pathData = t ? TOOTH_PATHS[t.template] : null;
  if (!t || !pathData) return null;

  const svgTransforms: string[] = [];
  if (t.rotate === 180) svgTransforms.push('rotate(180deg)');
  if (t.mirrorY) svgTransforms.push('scaleX(-1)');
  const cssTransform = svgTransforms.join(' ') || undefined;

  const occlusal = pathData.occlusal;
  const occlusalFill = getOcclusalFill(condition, isActive);
  const occlusalOutline = isActive ? '#4789d2' : '#c8c9c9';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
    {/* Occlusal plate — hàm trên: plate hiện trước (bên trên) thân răng */}
    {occlusal && !isImplant && jaw === 'upper' && (
      <OcclusalPlateSVG occlusal={occlusal} fill={occlusalFill} outline={occlusalOutline} cssTransform={cssTransform} />
    )}
    <svg
      viewBox={pathData.viewBox}
      width="36"
      height="64"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={`Răng ${fdi}`}
      style={{ display: 'block', transformOrigin: 'center', transform: cssTransform }}
    >
      {!isImplant && (
        <>
          <path d={pathData.boneBase} style={{ fill: '#fdecc5' }} />
          <path d={pathData.gumBase}  style={{ fill: '#f79f9a' }} />
          <path
            d={pathData.base}
            style={{ fill: fillColor, stroke: outline, strokeMiterlimit: 10, strokeWidth: 1 }}
          />
          {pathData.beauty.map((d, i) => (
            <path key={i} d={d} style={{ fill: '#fefefe' }} />
          ))}
          <path d={pathData.pulp} style={{ fill: '#fcc5bc' }} />

          {/* Overlay CARIES: 4 surface extract từ group #caries trong 11.svg */}
          {condition === 'CARIES' && CARIES_PATHS.map((d, i) => (
            <path
              key={i}
              d={d}
              style={{ fill: '#ef4444', stroke: '#991b1b', strokeWidth: 0.5, opacity: 0.9 }}
            />
          ))}

          {/* Overlay FILLED: 4 surface extract từ group #composite trong 11.svg */}
          {condition === 'FILLED' && FILLED_PATHS.map((d, i) => (
            <path
              key={i}
              d={d}
              style={{ fill: '#10b981', stroke: '#047857', strokeWidth: 0.5, opacity: 0.9 }}
            />
          ))}

          {/* Overlay CROWN: mão sứ phủ toàn thân, extract từ #zircon-crown trong 11.svg */}
          {condition === 'CROWN' && (
            <path
              d={CROWN_PATH}
              style={{ fill: '#fcd34d', stroke: '#d97706', strokeWidth: 0.8, opacity: 0.85 }}
            />
          )}
        </>
      )}

      {/* Trụ implant — thứ tự: thân vít → connector → bar → locatorScrew */}
      {isImplant && (
        <>
          <path d={pathData.implant.base}         style={{ fill: '#9ca3a6', stroke: '#7d8588', strokeWidth: 0.3 }} />
          <path d={pathData.implant.connector}    style={{ fill: '#b7c0c3' }} />
          <path d={pathData.implant.bar}          style={{ fill: '#8c9396' }} />
          <path d={pathData.implant.locatorScrew} style={{ fill: '#d9dee0', stroke: '#9ca3a6', strokeWidth: 0.5 }} />
        </>
      )}
    </svg>
    {/* Occlusal plate — hàm dưới: plate hiện sau (bên dưới) thân răng */}
    {occlusal && !isImplant && jaw === 'lower' && (
      <OcclusalPlateSVG occlusal={occlusal} fill={occlusalFill} outline={occlusalOutline} cssTransform={cssTransform} />
    )}
    </div>
  );
}

function MissingSlot({ isUpper }: { isUpper: boolean }) {
  const y0 = isUpper ? 10 : 34;
  return (
    <svg viewBox="0 0 44 80" width="34" height="80" xmlns="http://www.w3.org/2000/svg">
      <rect x="8" y={y0} width="28" height="36" rx="6"
        fill="rgba(148,163,184,0.08)"
        stroke="#94a3b8"
        strokeWidth="1.4"
        strokeDasharray="4,3"
      />
      <line x1="12" y1={y0 + 4}  x2="32" y2={y0 + 32} stroke="#94a3b8" strokeWidth="1.4" strokeLinecap="round"/>
      <line x1="32" y1={y0 + 4}  x2="12" y2={y0 + 32} stroke="#94a3b8" strokeWidth="1.4" strokeLinecap="round"/>
    </svg>
  );
}

function ToothCell({
  fdi, condition, isActive, jaw, readonly, onClick,
}: {
  fdi: number;
  condition: ToothCondition;
  isActive: boolean;
  jaw: 'upper' | 'lower';
  readonly: boolean;
  onClick: () => void;
}) {
  return (
    <div
      className={[
        'flex flex-col items-center gap-1',
        !readonly ? 'cursor-pointer select-none' : 'cursor-default',
      ].join(' ')}
      onClick={() => !readonly && onClick()}
      title={`Răng ${fdi} — ${CONDITION_META[condition].label}`}
    >
      <div className={[
        'rounded-lg p-0.5 transition-all duration-150',
        isActive
          ? 'ring-2 ring-sky-500 ring-offset-1 bg-sky-50'
          : !readonly ? 'hover:bg-neutral-100' : '',
      ].join(' ')}>
        <ToothAnatomySVG fdi={fdi} condition={condition} isActive={isActive} jaw={jaw} />
      </div>
      <span className={[
        'text-[11px] font-semibold tabular-nums leading-none',
        isActive ? 'text-sky-600' : 'text-neutral-400',
      ].join(' ')}>
        {fdi}
      </span>
    </div>
  );
}

interface Props {
  teeth: ToothRecordResponse[];
  onToothClick?: (toothNumber: number) => void;
  readonly?: boolean;
  activeTooth?: number | null;
}

const UPPER_ROW = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
const LOWER_ROW = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];

export default function DentalChart({
  teeth,
  onToothClick,
  readonly = false,
  activeTooth = null,
}: Props) {
  const conditionMap = new Map<number, ToothCondition>(
    teeth.map((t) => [t.toothNumber, t.condition])
  );
  const getCondition = (n: number): ToothCondition => conditionMap.get(n) ?? 'NORMAL';
  const abnormalCount = teeth.filter((t) => t.condition !== 'NORMAL').length;

  return (
    <div className="w-full bg-surface-raised rounded-2xl border border-neutral-200 p-4 sm:p-6 space-y-5 select-none">

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-neutral-100">
        <div>
          <h2 className="text-base font-semibold text-neutral-800 sm:text-lg">Sơ đồ Răng</h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            {readonly ? 'Sơ đồ tình trạng răng.' : 'Nhấp vào răng để ghi nhận tình trạng.'}
          </p>
        </div>
        <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700 border border-teal-200">
          {abnormalCount} răng có ghi nhận
        </span>
      </div>

      {/* Chart */}
      <div className="overflow-x-auto pb-2">
        <div className="min-w-[640px] space-y-3">

          <p className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider pl-1">Hàm trên</p>

          <div className="flex items-end gap-0.5 justify-center">
            {UPPER_ROW.slice(0, 8).map((fdi) => (
              <ToothCell key={fdi} fdi={fdi} jaw="upper"
                condition={getCondition(fdi)}
                isActive={activeTooth === fdi}
                readonly={readonly}
                onClick={() => onToothClick?.(fdi)}
              />
            ))}
            <div className="w-px self-stretch bg-neutral-200 mx-1"/>
            {UPPER_ROW.slice(8).map((fdi) => (
              <ToothCell key={fdi} fdi={fdi} jaw="upper"
                condition={getCondition(fdi)}
                isActive={activeTooth === fdi}
                readonly={readonly}
                onClick={() => onToothClick?.(fdi)}
              />
            ))}
          </div>

          <div className="flex items-center gap-2 px-2">
            <div className="flex-1 h-px bg-neutral-200"/>
            <span className="text-[10px] text-neutral-400 font-medium whitespace-nowrap">Đường nướu</span>
            <div className="flex-1 h-px bg-neutral-200"/>
          </div>

          <div className="flex items-start gap-0.5 justify-center">
            {LOWER_ROW.slice(0, 8).map((fdi) => (
              <ToothCell key={fdi} fdi={fdi} jaw="lower"
                condition={getCondition(fdi)}
                isActive={activeTooth === fdi}
                readonly={readonly}
                onClick={() => onToothClick?.(fdi)}
              />
            ))}
            <div className="w-px self-stretch bg-neutral-200 mx-1"/>
            {LOWER_ROW.slice(8).map((fdi) => (
              <ToothCell key={fdi} fdi={fdi} jaw="lower"
                condition={getCondition(fdi)}
                isActive={activeTooth === fdi}
                readonly={readonly}
                onClick={() => onToothClick?.(fdi)}
              />
            ))}
          </div>

          <p className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider pl-1">Hàm dưới</p>

        </div>
      </div>

      {/* Legend */}
      <div className="pt-3 border-t border-neutral-100">
        <p className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-2">Chú giải</p>
        <div className="flex flex-wrap gap-2">
          {(Object.entries(CONDITION_META) as [ToothCondition, { label: string; color: string }][]).map(
            ([key, meta]) => (
              <span key={key}
                className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 px-2.5 py-1 text-xs font-semibold text-neutral-600 bg-surface">
                <span className="h-2.5 w-2.5 rounded-full border border-neutral-300"
                  style={{ backgroundColor: meta.color }}/>
                {meta.label}
              </span>
            )
          )}
        </div>
      </div>
    </div>
  );
}
