/**
 * DentalChart.tsx
 * Sơ đồ 32 răng FDI phong cách lâm sàng: men răng gradient, nướu hồng, vệt bắt sáng.
 *
 * Hàng trên: 18 17 16 15 14 13 12 11 | 21 22 23 24 25 26 27 28 (chân răng hướng lên)
 * Hàng dưới: 48 47 46 45 44 43 42 41 | 31 32 33 34 35 36 37 38 (chân răng hướng xuống)
 *
 * Hình dạng giải phẫu lấy từ 4 template trong data/toothPaths (răng cửa, nanh, tiền hàm,
 * hàm lớn). 32 răng tạo bằng rotate + mirror. Mọi gradient khai báo một lần trong ToothDefs,
 * id gắn tiền tố useId để nhiều chart trên cùng trang không đè nhau.
 *
 * Cách hiển thị tình trạng:
 * - CARIES: mảng đỏ pastel mờ viền ở mặt nhai và kẽ răng, kèm điểm hố sâu.
 * - FILLED: miếng trám xanh mint hòa trộn ở mặt nhai.
 * - CROWN: mão sứ trắng ngọc bóng phủ phần thân, chân răng giữ nguyên.
 * - IMPLANT: bỏ chân răng tự nhiên, thay bằng trụ titan có ren, phía trên là mão sứ.
 * - MISSING: bóng răng mờ nét đứt cùng dấu X đỏ nét đứt.
 */
import { useId, type ReactNode } from 'react';
import type { ToothCondition, ToothRecordResponse } from '../../api/dentalChartApi';
import type { OcclusalData } from '../../data/toothPaths';
import { TOOTH_PATHS, TOOTH_TRANSFORM } from '../../data/toothPaths';

const CONDITION_META: Record<ToothCondition, { label: string; color: string }> = {
  NORMAL:  { label: 'Bình thường', color: '#F5E8D0' },
  CARIES:  { label: 'Sâu răng',    color: '#F87171' },
  FILLED:  { label: 'Đã trám',     color: '#4ADE80' },
  CROWN:   { label: 'Bọc sứ',      color: '#F8FAFC' },
  IMPLANT: { label: 'Implant',     color: '#60A5FA' },
  MISSING: { label: 'Mất răng',    color: '#94A3B8' },
};

// Viền mềm màu ngà thay cho stroke đen
const SOFT_EDGE = '#C9B38A';
// Ranh giới cổ răng trong hệ tọa độ template: từ y này trở xuống là thân (mão), phía trên là chân răng
const CROWN_TOP = 36;

const urlRef = (uid: string, name: string) => `url(#${uid}-${name})`;

// Khai báo toàn bộ gradient và filter dùng chung, render một lần ở đầu chart
function ToothDefs({ uid }: { uid: string }) {
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute' }}>
      <defs>
        {/* Men và ngà răng: sáng ở tâm thân, ấm dần ra mép */}
        <radialGradient id={`${uid}-enamelFlat`} cx="0.5" cy="0.45" r="0.75">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.35" stopColor="#FFFDF7" />
          <stop offset="0.7" stopColor="#F5E8D0" />
          <stop offset="1" stopColor="#E2C9A1" />
        </radialGradient>
        <radialGradient id={`${uid}-enamel`} cx="0.42" cy="0.7" r="0.7">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.35" stopColor="#FFFDF7" />
          <stop offset="0.7" stopColor="#F5E8D0" />
          <stop offset="1" stopColor="#E2C9A1" />
        </radialGradient>
        {/* Đổ bóng chân răng, sẫm dần về phía chóp */}
        <linearGradient id={`${uid}-root`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#B8945F" stopOpacity="0.5" />
          <stop offset="0.5" stopColor="#B8945F" stopOpacity="0" />
          <stop offset="1" stopColor="#B8945F" stopOpacity="0" />
        </linearGradient>
        {/* Xương ổ răng */}
        <linearGradient id={`${uid}-bone`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F3DDA8" />
          <stop offset="1" stopColor="#FCEFCB" />
        </linearGradient>
        {/* Nướu: đậm ở xa cổ răng, hồng sáng ở sát cổ răng */}
        <linearGradient id={`${uid}-gum`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E11D48" stopOpacity="0.65" />
          <stop offset="1" stopColor="#F472B6" />
        </linearGradient>
        {/* Trụ titan y tế */}
        <linearGradient id={`${uid}-titan`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#475569" />
          <stop offset="0.3" stopColor="#60A5FA" />
          <stop offset="0.5" stopColor="#E2E8F0" />
          <stop offset="0.75" stopColor="#64748B" />
          <stop offset="1" stopColor="#475569" />
        </linearGradient>
        {/* Cổ nối abutment */}
        <linearGradient id={`${uid}-collar`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#64748B" />
          <stop offset="0.5" stopColor="#E2E8F0" />
          <stop offset="1" stopColor="#64748B" />
        </linearGradient>
        {/* Mão sứ trắng ngọc bóng */}
        <radialGradient id={`${uid}-gold`} cx="0.5" cy="0.4" r="0.8">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.25" stopColor="#FEFEFE" />
          <stop offset="0.6" stopColor="#F8FAFC" />
          <stop offset="0.85" stopColor="#F1F5F9" />
          <stop offset="1" stopColor="#E2E8F0" />
        </radialGradient>
        {/* Mảng sâu: đỏ pastel mờ dần ra rìa */}
        <radialGradient id={`${uid}-caries`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#EF4444" stopOpacity="0.85" />
          <stop offset="0.55" stopColor="#F87171" stopOpacity="0.55" />
          <stop offset="1" stopColor="#F87171" stopOpacity="0" />
        </radialGradient>
        {/* Miếng trám composite xanh mint */}
        {/* Miếng trám composite: tâm sáng lệch trên trái, tối dần ra mép như khối bóng */}
        <radialGradient id={`${uid}-filling`} cx="0.5" cy="0.5" r="0.62" fx="0.36" fy="0.3">
          <stop offset="0" stopColor="#D1FAE5" />
          <stop offset="0.35" stopColor="#6EE7B7" />
          <stop offset="0.75" stopColor="#4ADE80" />
          <stop offset="1" stopColor="#22C55E" />
        </radialGradient>
        {/* Blur cho các lớp của miếng trám, đơn vị theo hệ tọa độ đơn vị -1..1 của FillingPatch */}
        <filter id={`${uid}-fsoft`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="0.1" />
        </filter>
        <filter id={`${uid}-fhi`} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="0.07" />
        </filter>
        {/* Vệt bắt sáng trên mặt trước thân răng */}
        <linearGradient id={`${uid}-gloss`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="0.25" stopColor="#FFFFFF" stopOpacity="0.85" />
          <stop offset="0.75" stopColor="#FFFFFF" stopOpacity="0.5" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <filter id={`${uid}-soft`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="0.9" />
        </filter>
        <filter id={`${uid}-pit`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="0.4" />
        </filter>
        {/* Vùng thân răng (từ đường nướu trở xuống), dùng để cắt mão sứ và mão implant */}
        <clipPath id={`${uid}-body`}>
          <rect x="-5" y={CROWN_TOP} width="60" height="60" />
        </clipPath>
      </defs>
    </svg>
  );
}

// Nền mặt nhai giữ màu men răng, chỉ mão sứ đổi sang vàng. Sâu và trám vẽ thành mảng riêng phía trên
function getPlateFill(condition: ToothCondition, uid: string): string {
  return condition === 'CROWN' ? urlRef(uid, 'gold') : urlRef(uid, 'enamelFlat');
}

function getPlateEdge(condition: ToothCondition): string {
  return condition === 'CROWN' ? '#CBD5E1' : SOFT_EDGE;
}

type ToothSvgProps = {
  condition: ToothCondition;
  jaw: 'upper' | 'lower';
  fdi: number;
  uid: string;
};

// Hình khối miếng trám trong hệ tọa độ đơn vị -1..1, viền lượn không đều như vật liệu trám thật
const FILLING_BLOB =
  'M-0.9 0.1C-0.95 -0.45 -0.45 -0.9 0.05 -0.85C0.6 -0.95 0.95 -0.4 0.88 0.12C0.98 0.6 0.5 0.95 0 0.88C-0.55 0.98 -0.98 0.6 -0.9 0.1Z';

/**
 * Miếng trám composite 3D: bóng đổ chìm dưới viền, thân gradient mint,
 * viền cạnh (marginal ridge) xanh sẫm, vùng sáng mềm và điểm bắt sáng.
 * (cx, cy) là tâm, (rx, ry) là bán kính theo hệ tọa độ của SVG chứa nó.
 */
function FillingPatch({ uid, cx, cy, rx, ry }: { uid: string; cx: number; cy: number; rx: number; ry: number }) {
  return (
    <g transform={`translate(${cx} ${cy}) scale(${rx} ${ry})`}>
      {/* Bóng chìm: miếng trám nằm lõm vào men răng */}
      <path d={FILLING_BLOB} transform="translate(0.05 0.1) scale(1.06)"
        fill="#14532D" opacity="0.3" filter={urlRef(uid, 'fsoft')} />
      {/* Thân miếng trám và viền cạnh */}
      <path d={FILLING_BLOB} fill={urlRef(uid, 'filling')}
        stroke="#15803D" strokeOpacity="0.75" strokeWidth="0.07" strokeLinejoin="round" />
      {/* Vùng sáng mềm phía trên trái */}
      <path d={FILLING_BLOB} transform="translate(-0.14 -0.18) scale(0.5)"
        fill="#FFFFFF" opacity="0.5" filter={urlRef(uid, 'fhi')} />
      {/* Điểm bắt sáng gắt tạo cảm giác bóng */}
      <ellipse cx="-0.34" cy="-0.42" rx="0.17" ry="0.09" fill="#FFFFFF" opacity="0.9"
        transform="rotate(-28 -0.34 -0.42)" />
      {/* Vài hạt hạt độn nhỏ tạo kết cấu composite */}
      <circle cx="0.28" cy="0.22" r="0.04" fill="#FFFFFF" opacity="0.4" />
      <circle cx="0.1" cy="0.45" r="0.03" fill="#FFFFFF" opacity="0.35" />
      <circle cx="0.46" cy="-0.1" r="0.03" fill="#166534" opacity="0.3" />
    </g>
  );
}

// Mặt nhai nhìn từ trên, chỉ có ở tiền hàm và hàm lớn
function OcclusalPlateSVG({
  occlusal, condition, uid, fdi, cssTransform,
}: {
  occlusal: OcclusalData;
  condition: ToothCondition;
  uid: string;
  fdi: number;
  cssTransform: string | undefined;
}) {
  const fill = getPlateFill(condition, uid);
  const edge = getPlateEdge(condition);
  // Tâm và bán kính tương đối theo viewBox của mặt nhai để mảng sâu/trám luôn nằm giữa múi
  const [, , vw, vh] = occlusal.viewBox.trim().split(/\s+/).map(Number);
  const clipId = `${uid}-p${fdi}`;
  return (
    <div style={{ width: '100%', aspectRatio: '36 / 31' }}>
      <svg
        viewBox={occlusal.viewBox}
        width="100%"
        height="100%"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        style={{ display: 'block', transformOrigin: 'center', transform: cssTransform }}
      >
        <path d={occlusal.boneBase} fill={urlRef(uid, 'bone')} />
        <path d={occlusal.gumTop} fill={urlRef(uid, 'gum')} />
        <path d={occlusal.gumBottom} fill={urlRef(uid, 'gum')} />
        <path d={occlusal.background} fill={fill} stroke={edge} strokeWidth="0.6" strokeOpacity="0.7" strokeLinejoin="round" />
        {occlusal.cusps.map((d, i) => (
          <path key={i} d={d} fill={fill} opacity={0.6} />
        ))}
        {occlusal.fissures.map((d, i) => (
          <path key={i} d={d} fill="none" stroke="#B59B6E" strokeOpacity="0.55" strokeWidth="0.8" strokeLinecap="round" />
        ))}

        {/* Mảng sâu hoặc miếng trám ở rãnh nhai, cắt theo viền mặt nhai */}
        {(condition === 'CARIES' || condition === 'FILLED') && (
          <>
            <clipPath id={clipId}>
              <path d={occlusal.background} />
            </clipPath>
            <g clipPath={`url(#${clipId})`}>
              {condition === 'CARIES' ? (
                <>
                  <g filter={urlRef(uid, 'soft')}>
                    <ellipse cx={vw / 2} cy={vh / 2} rx={vw * 0.22} ry={vh * 0.2} fill={urlRef(uid, 'caries')} />
                    <ellipse cx={vw * 0.34} cy={vh * 0.4} rx={vw * 0.1} ry={vh * 0.1} fill={urlRef(uid, 'caries')} opacity="0.8" />
                  </g>
                  <circle cx={vw / 2} cy={vh / 2} r={vh * 0.05} fill="#B91C1C" opacity="0.7" filter={urlRef(uid, 'pit')} />
                </>
              ) : (
                <FillingPatch uid={uid} cx={vw / 2} cy={vh / 2} rx={vw * 0.22} ry={vh * 0.2} />
              )}
            </g>
          </>
        )}
      </svg>
    </div>
  );
}

// Khung tỉ lệ cố định để mọi răng co giãn đồng đều theo bề ngang ô
function ToothBox({ children }: { children: ReactNode }) {
  return <div style={{ width: '100%', aspectRatio: '36 / 64' }}>{children}</div>;
}

function ToothAnatomySVG({ condition, jaw, fdi, uid }: ToothSvgProps) {
  const t = TOOTH_TRANSFORM[fdi];
  const pathData = t ? TOOTH_PATHS[t.template] : null;
  if (!t || !pathData) return null;

  // Dùng đúng mapping FDI: hàm trên giữ hướng gốc, hàm dưới xoay 180 độ; răng bên trái mirror ngang.
  const transforms: string[] = [];
  if (t.rotate === 180) transforms.push('rotate(180deg)');
  if (t.mirrorY) transforms.push('scaleX(-1)');
  const cssTransform = transforms.join(' ') || undefined;
  const svgStyle = { display: 'block', transformOrigin: 'center', transform: cssTransform } as const;

  // Mất răng: bóng răng mờ nét đứt, dấu X đỏ nét đứt nằm ở thân
  if (condition === 'MISSING') {
    return (
      <ToothBox>
        <svg viewBox={pathData.viewBox} width="100%" height="100%" xmlns="http://www.w3.org/2000/svg"
          role="img" aria-label={`Răng ${fdi}, mất răng`} style={svgStyle}>
          <path d={pathData.base} fill="#E2E8F0" fillOpacity="0.3"
            stroke="#CBD5E1" strokeWidth="0.8" strokeOpacity="0.7" strokeDasharray="2.5 2" strokeLinejoin="round" />
          <g stroke="#EF4444" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="3 3" opacity="0.8">
            <line x1="12" y1="44" x2="28" y2="62" />
            <line x1="28" y1="44" x2="12" y2="62" />
          </g>
        </svg>
      </ToothBox>
    );
  }

  const isImplant = condition === 'IMPLANT';
  const isCrown = condition === 'CROWN';
  const occlusal = pathData.occlusal;
  const clipId = `${uid}-t${fdi}`;
  const clipUrl = `url(#${clipId})`;
  // Beauty highlight mờ bớt khi có tình trạng để màu tình trạng nổi lên
  const beautyOpacity = condition === 'NORMAL' ? 0.85 : 0.45;

  const plate = occlusal && !isImplant ? (
    <OcclusalPlateSVG occlusal={occlusal} condition={condition} uid={uid} fdi={fdi} cssTransform={cssTransform} />
  ) : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, width: '100%' }}>
      {jaw === 'upper' && plate}

      <ToothBox>
        <svg viewBox={pathData.viewBox} width="100%" height="100%" xmlns="http://www.w3.org/2000/svg"
          role="img" aria-label={`Răng ${fdi}`} style={svgStyle}>
          <clipPath id={clipId}>
            <path d={pathData.base} />
          </clipPath>

          {/* Xương ổ răng và nướu, vẽ trước để thân răng đè lên tạo cảm giác nướu ôm cổ răng */}
          <path d={pathData.boneBase} fill={urlRef(uid, 'bone')} />
          <path d={pathData.gumBase} fill={urlRef(uid, 'gum')} />

          {!isImplant && (
            <>
              {/* Thân và chân răng ngà, viền mềm thay stroke đen */}
              <path d={pathData.base} fill={urlRef(uid, 'enamel')}
                stroke={SOFT_EDGE} strokeWidth="0.5" strokeOpacity="0.8" strokeLinejoin="round" />
              {/* Đổ bóng nhẹ phần chân răng */}
              <path d={pathData.base} fill={urlRef(uid, 'root')} />
              {/* Tủy răng, rất nhạt */}
              <path d={pathData.pulp} fill="#F9C9B8" opacity="0.5" />

              {condition === 'CARIES' && (
                <g clipPath={clipUrl}>
                  <g filter={urlRef(uid, 'soft')}>
                    <ellipse cx="20" cy="58" rx="8" ry="6" fill={urlRef(uid, 'caries')} />
                    <ellipse cx="11.5" cy="48" rx="4.5" ry="6" fill={urlRef(uid, 'caries')} opacity="0.8" />
                    <ellipse cx="29" cy="50" rx="4" ry="5" fill={urlRef(uid, 'caries')} opacity="0.7" />
                  </g>
                  {/* Hố sâu chìm và vệt xoáy ở tâm tổn thương */}
                  <circle cx="20" cy="58" r="1.7" fill="#B91C1C" opacity="0.7" filter={urlRef(uid, 'pit')} />
                  <path d="M19.2 58a0.8 0.8 0 1 1 1.6 0a1.7 1.7 0 1 1 -3.4 0a2.6 2.6 0 1 1 5.2 0"
                    fill="none" stroke="#991B1B" strokeWidth="0.5" strokeLinecap="round" opacity="0.6" />
                </g>
              )}

              {condition === 'FILLED' && (
                <g clipPath={clipUrl}>
                  <FillingPatch uid={uid} cx={20} cy={54} rx={7.5} ry={8} />
                </g>
              )}

              {isCrown && (
                <>
                  {/* Mão sứ trắng ngọc chỉ bọc phần thân, chân răng giữ nguyên */}
                  <path d={pathData.base} clipPath={urlRef(uid, 'body')} fill={urlRef(uid, 'gold')}
                    stroke="#CBD5E1" strokeWidth="0.6" strokeLinejoin="round" />
                  <path d={pathData.base} clipPath={urlRef(uid, 'body')} fill="none"
                    stroke="#FFFFFF" strokeWidth="0.5" strokeOpacity="0.95" strokeLinejoin="round" />
                </>
              )}
            </>
          )}

          {isImplant && (
            <>
              {/* Trụ titan có ren thay hoàn toàn chân răng tự nhiên */}
              <path d={pathData.implant.base} fill={urlRef(uid, 'titan')} stroke="#334155" strokeWidth="0.25" />
              {/* Cổ nối abutment */}
              <path d={pathData.implant.connector} fill={urlRef(uid, 'collar')} stroke="#475569" strokeWidth="0.3" />
              {/* Mão sứ phía trên trụ */}
              <path d={pathData.base} clipPath={urlRef(uid, 'body')} fill={urlRef(uid, 'enamel')}
                stroke="#94A3B8" strokeWidth="0.6" strokeLinejoin="round" />
            </>
          )}

          {/* Lớp bắt sáng trên mặt trước thân răng, cắt theo hình dạng răng */}
          <g clipPath={clipUrl}>
            {pathData.beauty.map((d, i) => (
              <path key={i} d={d} fill="#FFFFFF" opacity={beautyOpacity} />
            ))}
            <ellipse cx="14.5" cy="51" rx="2.3" ry="8" fill={urlRef(uid, 'gloss')}
              transform="rotate(-5 14.5 51)" opacity={isImplant || isCrown ? 0.9 : 0.75} />
          </g>
        </svg>
      </ToothBox>

      {jaw === 'lower' && plate}
    </div>
  );
}

function ToothCell({
  fdi, condition, isActive, jaw, readonly, uid, onClick,
}: {
  fdi: number;
  condition: ToothCondition;
  isActive: boolean;
  jaw: 'upper' | 'lower';
  readonly: boolean;
  uid: string;
  onClick: () => void;
}) {
  return (
    <div
      data-fdi={fdi}
      className={[
        'flex min-w-0 flex-1 basis-0 flex-col items-center gap-0.5',
        'max-w-[52px]',
        !readonly ? 'cursor-pointer select-none rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dental-600' : 'cursor-default',
      ].join(' ')}
      onClick={() => !readonly && onClick()}
      // Khi sửa được, mỗi răng là một nút: Tab để tới, Enter hoặc Space để mở ô ghi nhận
      role={readonly ? undefined : 'button'}
      tabIndex={readonly ? undefined : 0}
      aria-pressed={readonly ? undefined : isActive}
      aria-label={`Răng ${fdi} - ${CONDITION_META[condition].label}`}
      onKeyDown={(event) => {
        if (readonly) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onClick();
        }
      }}
      title={`Răng ${fdi} - ${CONDITION_META[condition].label}`}
    >
      <div className={[
        'w-full rounded-lg p-0.5 transition-all duration-150',
        isActive
          ? 'ring-2 ring-dental-500 ring-offset-1 bg-dental-50 shadow-md'
          : !readonly ? 'hover:bg-neutral-100' : '',
      ].join(' ')}>
        <ToothAnatomySVG fdi={fdi} condition={condition} jaw={jaw} uid={uid} />
      </div>
      <span className={[
        'rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums leading-none transition-colors sm:text-[11px]',
        isActive ? 'bg-dental-500 text-white' : 'text-neutral-600',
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
  /** Giữ lại để tương thích với DentalChartEditor, chart hiện luôn vẽ bằng SVG gradient */
  useImageAsset?: boolean;
}

const UPPER_ROW = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
const LOWER_ROW = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];

export default function DentalChart({
  teeth,
  onToothClick,
  readonly = false,
  activeTooth = null,
}: Props) {
  // useId có dấu hai chấm, bỏ đi để dùng an toàn trong url(#id)
  const uid = `dc${useId().replace(/:/g, '')}`;

  const conditionMap = new Map<number, ToothCondition>(
    teeth.map((t) => [t.toothNumber, t.condition])
  );
  const getCondition = (n: number): ToothCondition => conditionMap.get(n) ?? 'NORMAL';
  const abnormalCount = teeth.filter((t) => t.condition !== 'NORMAL').length;

  // Render một hàm, chia đôi hai cung bằng vạch dọc giữa
  const renderRow = (row: number[], jaw: 'upper' | 'lower') => (
    <div className={['flex justify-center gap-0.5 sm:gap-1', jaw === 'upper' ? 'items-end' : 'items-start'].join(' ')}>
      {row.slice(0, 8).map((fdi) => (
        <ToothCell key={fdi} fdi={fdi} jaw={jaw} uid={uid}
          condition={getCondition(fdi)}
          isActive={activeTooth === fdi}
          readonly={readonly}
          onClick={() => onToothClick?.(fdi)}
        />
      ))}
      <div className="w-px self-stretch bg-neutral-300 mx-0.5 sm:mx-1" />
      {row.slice(8).map((fdi) => (
        <ToothCell key={fdi} fdi={fdi} jaw={jaw} uid={uid}
          condition={getCondition(fdi)}
          isActive={activeTooth === fdi}
          readonly={readonly}
          onClick={() => onToothClick?.(fdi)}
        />
      ))}
    </div>
  );

  return (
    <div className="w-full bg-surface-raised rounded-2xl border border-neutral-200 p-3 sm:p-6 space-y-5 select-none">
      <ToothDefs uid={uid} />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-neutral-100">
        <div>
          <h2 className="text-base font-semibold text-neutral-800 sm:text-lg">Sơ đồ Răng</h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            {readonly ? 'Sơ đồ tình trạng răng.' : 'Nhấp vào răng để ghi nhận tình trạng.'}
          </p>
        </div>
        {abnormalCount > 0 && (
          <span className="rounded-full bg-dental-50 px-3 py-1 text-xs font-semibold text-dental-700 border border-dental-200">
            {abnormalCount} răng có ghi nhận
          </span>
        )}
      </div>

      {/* Chart co giãn theo container, không có thanh cuộn ngang */}
      <div className="w-full space-y-3 rounded-xl bg-neutral-200 p-3 sm:p-4">
        <p className="text-[11px] font-semibold text-neutral-600 uppercase tracking-wider pl-1">Hàm trên</p>

        {renderRow(UPPER_ROW, 'upper')}

        {/* Divider đường nướu */}
        <div className="flex items-center gap-2 px-2">
          <div className="flex-1 h-px bg-neutral-300" />
          <span className="text-[10px] text-neutral-400 font-medium whitespace-nowrap bg-neutral-100 px-3 py-0.5 rounded-full border border-neutral-200">
            Đường nướu
          </span>
          <div className="flex-1 h-px bg-neutral-300" />
        </div>

        {renderRow(LOWER_ROW, 'lower')}

        <p className="text-[11px] font-semibold text-neutral-600 uppercase tracking-wider pl-1">Hàm dưới</p>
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
                  style={{ backgroundColor: meta.color }} />
                {meta.label}
              </span>
            )
          )}
        </div>
      </div>
    </div>
  );
}
