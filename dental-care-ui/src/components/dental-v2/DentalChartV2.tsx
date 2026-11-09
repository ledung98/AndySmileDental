/**
 * DentalChartV2.tsx — Clinical Arch Chart (V2)
 *
 * Kiến trúc khác hẳn V1:
 *  - MỘT SVG duy nhất cho toàn bộ cung hàm (không phải 32 ô rời rạc)
 *  - Răng nằm trên cung parabol, mỗi răng xoay vuông góc với tiếp tuyến cung
 *  - Dải nướu LIỀN MẠCH chạy suốt cung, ôm cổ từng răng + nhú nướu interdental
 *  - Chân răng bị clip (chỉ hiện thân/mão) → giống ảnh lâm sàng
 *  - Xương ổ răng vẽ thành dải bao phía ngoài
 *  - Bệnh lý KHÔNG tô đè lên răng: răng giữ men tự nhiên, dùng badge marker
 *  - Giải phẫu mặt cắt nằm ở PANEL BÊN CẠNH (không phải modal overlay)
 */
import { useId, useMemo, useState } from 'react';
import type { ToothCondition, ToothRecordResponse } from '../../api/dentalChartApi';
import { TOOTH_PATHS, TOOTH_TRANSFORM } from '../../data/toothPaths';

/* ------------------------------------------------------------------ *
 * Hằng số hình học của cung hàm
 * ------------------------------------------------------------------ */
const VB_W = 900;
const VB_H = 360;

const ARCH_CX = 450;      // tâm cung theo trục X
const ARCH_RX = 340;      // bán trục ngang của cung
const ARCH_RY = 70;       // bán trục dọc của cung
const THETA_MAX = 1.30;   // góc cực đại của cung (rad)

const Y_UPPER = 96;       // đường nướu hàm trên tại tâm cung
const Y_LOWER = 302;      // đường nướu hàm dưới tại tâm cung

/**
 * Hệ số phóng răng: chọn để TỔNG bề rộng mào (sau phóng) khớp chiều dài cung,
 * nhờ vậy 16 răng kín khít trên cung mà không chồng lấn.
 *   tổng bề rộng template = 423.4 → ×1.58 = 669 ≈ chiều dài cung
 */
const TOOTH_SCALE = 1.58;

/**
 * Template răng vẽ theo trục Y xuống (extract từ React-Advanced-Odontogram):
 *   y ≈ 3..9   → CHÂN RĂNG (nằm trong xương ổ răng)
 *   y ≈ 15..36 → LỢI
 *   y ≈ 36     → CỔ RĂNG  (điểm neo)
 *   y ≈ 63..66 → MÀO RĂNG (đỉnh)
 * → hướng từ chân lên mào trong local space là +Y.
 */
const NECK_Y = 36;
/** Tâm X của cổ răng, đo thực tế trên từng template */
const NECK_CX: Record<number, number> = { 11: 20.1, 13: 19.5, 14: 19.5, 16: 20.8 };
/** Y của mào răng (đỉnh) trong hệ tọa độ template */
const TIP_Y: Record<number, number> = { 11: 63.7, 13: 65.5, 14: 65.6, 16: 65.6 };
/** Bề rộng mào răng (đo thật từ path) — dùng để phân bổ slot theo tỉ lệ tự nhiên */
const CROWN_W: Record<number, number> = { 11: 24.6, 13: 22.2, 14: 24.4, 16: 30.5 };

const GUM_H = 20;    // bề dày dải nướu (đo vuông góc cung)
const BONE_H = 38;   // bề dày dải xương ổ răng
const GUM_OVERLAP = 5; // độ chồng của nướu lên mào răng
/**
 * Đường cung = ĐƯỜNG NƯỚU (đi qua cổ răng).
 * Dải nướu ôm cổ: biên ngoài lấn lên mào răng, biên trong lấn vào chân răng.
 * Xương ổ răng nằm phía trong nướu.
 */
const GUM_OUTER = GUM_OVERLAP;   // lấn lên mào
const GUM_INNER = -GUM_H;        // lấn vào chân
const BONE_INNER = GUM_INNER - BONE_H;

const UPPER_ROW = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
const LOWER_ROW = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];

/* ------------------------------------------------------------------ *
 * Metadata tình trạng
 * ------------------------------------------------------------------ */
const CONDITION_META: Record<ToothCondition, { label: string; color: string; icon: string }> = {
  NORMAL:  { label: 'Bình thường', color: '#10B981', icon: '✓' },
  CARIES:  { label: 'Sâu răng',    color: '#EF4444', icon: '!' },
  FILLED:  { label: 'Đã tram', color: '#34D399', icon: '◆' },
  CROWN:   { label: 'Bọc sứ',      color: '#F59E0B', icon: '★' },
  IMPLANT: { label: 'Implant',     color: '#3B82F6', icon: '⚙' },
  MISSING: { label: 'Mất răng',    color: '#94A3B8', icon: '✕' },
};

const ANATOMY_LAYERS = [
  { label: 'Men răng (Enamel)', color: '#FFFDF7', detail: 'Mô cứng nhất cơ thể, không tái tạo được' },
  { label: 'Ngà răng (Dentin)', color: '#F0DFBE', detail: 'Mô nền, có ống ngà chứa tủy răng' },
  { label: 'Tủy răng (Pulp)', color: '#EF4444', detail: 'Mạch máu và thần kinh chi phối' },
  { label: 'Lợi (Gingiva)', color: '#F472B6', detail: 'Mô mềm bảo vệ cổ và cổ chân răng' },
  { label: 'Xương ổ răng (Alveolar)', color: '#FCEFCB', detail: 'Xương hàm neo giữ chân răng' },
];

/* ------------------------------------------------------------------ *
 * Hình học cung
 * ------------------------------------------------------------------ */
interface Slot {
  fdi: number;
  /** Điểm neo (cổ răng) trên cung */
  x: number;
  y: number;
  /** đơn vị hướng từ nướu → mào răng (hướng răng mọc) */
  nx: number;
  ny: number;
  /** góc xoay (độ) để răng vuông góc với cung */
  rot: number;
  /** có mirror ngang hay không (để cung đối xứng trái–phải) */
  mirror: boolean;
}

/**
 * Vị trí điểm trên cung ứng với tham số θ.
 *  - Hàm trên: hình ∩ (giữa cao, hai bên thấp) — răng mọc XUỐNG về giữa biểu đồ
 *  - Hàm dưới: hình ∪ (giữa thấp, hai bên cao) — răng mọc LÊN về giữa biểu đồ
 */
function archPoint(jaw: 'upper' | 'lower', theta: number) {
  const x = ARCH_CX + ARCH_RX * Math.sin(theta);
  const y = jaw === 'upper'
    ? Y_UPPER + ARCH_RY * (1 - Math.cos(theta))
    : Y_LOWER - ARCH_RY * (1 - Math.cos(theta));
  // tiếp tuyến
  const tx = ARCH_RX * Math.cos(theta);
  const ty = jaw === 'upper' ? ARCH_RY * Math.sin(theta) : -ARCH_RY * Math.sin(theta);
  const tl = Math.hypot(tx, ty) || 1;
  // hướng răng mọc: vuông góc tiếp tuyến, hướng về giữa biểu đồ
  const nx = jaw === 'upper' ? -ty / tl : ty / tl;
  const ny = jaw === 'upper' ? tx / tl : -tx / tl;
  return { x, y, nx, ny };
}

/**
 * Bảng tra cung tham số hóa theo CHIỀU DÀI cung.
 * Trên ellipse, góc θ không phân bổ đều theo độ dài → phải dùng arc-length
 * để các răng có khoảng cách đều nhau trên cung.
 */
interface ArchTable {
  /** θ tại mỗi mốc arc-length (0..1) */
  thetas: number[];
  /** tổng chiều dài cung */
  length: number;
}

const ARC_SAMPLES = 720;

function buildArchTable(jaw: 'upper' | 'lower'): ArchTable {
  const cum: number[] = [0];
  let prev = archPoint(jaw, -THETA_MAX);
  for (let i = 1; i <= ARC_SAMPLES; i++) {
    const theta = -THETA_MAX + (i / ARC_SAMPLES) * THETA_MAX * 2;
    const p = archPoint(jaw, theta);
    cum.push(cum[i - 1] + Math.hypot(p.x - prev.x, p.y - prev.y));
    prev = p;
  }
  const length = cum[ARC_SAMPLES];
  // tra cứu nhanh: thetas[i] là θ tại arc-length = (i/N)*length
  const thetas: number[] = [];
  let j = 0;
  for (let i = 0; i <= ARC_SAMPLES; i++) {
    const target = (i / ARC_SAMPLES) * length;
    while (j < ARC_SAMPLES && cum[j + 1] < target) j++;
    const seg = cum[j + 1] - cum[j] || 1;
    const frac = (target - cum[j]) / seg;
    thetas.push(-THETA_MAX + ((j + frac) / ARC_SAMPLES) * THETA_MAX * 2);
  }
  return { thetas, length };
}

function thetaAtArc(table: ArchTable, s: number): number {
  const t = Math.max(0, Math.min(1, s / table.length));
  const idx = t * ARC_SAMPLES;
  const i = Math.min(ARC_SAMPLES, Math.floor(idx));
  const f = idx - i;
  return table.thetas[i] * (1 - f) + table.thetas[Math.min(ARC_SAMPLES, i + 1)] * f;
}

function buildSlots(row: number[], jaw: 'upper' | 'lower', table: ArchTable): Slot[] {
  // Phân bổ theo bề rộng mào răng → răng kín khít, tỉ lệ tự nhiên
  const widths = row.map((fdi) => {
    const t = TOOTH_TRANSFORM[fdi];
    return CROWN_W[t?.template ?? 11] ?? 24;
  });
  const total = widths.reduce((a, b) => a + b, 0);

  const slots: Slot[] = [];
  let acc = 0;
  row.forEach((fdi, i) => {
    const mid = acc + widths[i] / 2;
    acc += widths[i];
    // vị trí theo arc-length (dùng chung tỉ lệ với bề rộng mào)
    const theta = thetaAtArc(table, (mid / total) * table.length);

    const { x, y, nx, ny } = archPoint(jaw, theta);

    // local +Y (hướng mào răng) → (nx, ny):  rotate(φ) biến (0,1) → (-sinφ, cosφ)
    // nên -sinφ = nx, cosφ = ny → φ = atan2(-nx, ny)
    const rot = (Math.atan2(-nx, ny) * 180) / Math.PI;

    // Răng đối xứng qua trục giữa cung thì hình ảnh phản ngang.
    // Dùng chính quy tắc của V1 (TOOTH_TRANSFORM.mirrorY) để giữ đúng thế răng.
    const mirror = !!TOOTH_TRANSFORM[fdi]?.mirrorY;

    // Đường cung = ĐƯỜNG NƯỚU → đi qua CỔ RĂNG. Mào răng vươn ra ngoài cung.
    slots.push({
      fdi,
      x, y,
      nx, ny, rot, mirror,
    });
  });

  return slots;
}

/**
 * Dải đôi dọc theo cung.
 * d0, d1: khoảng cách có dấu theo hướng răng mọc (dương = về phía mào răng).
 */
function archBand(jaw: 'upper' | 'lower', d0: number, d1: number): string {
  const a: string[] = [];
  const b: string[] = [];
  const N = 72;
  for (let i = 0; i <= N; i++) {
    const theta = -THETA_MAX + (i / N) * THETA_MAX * 2;
    const { x, y, nx, ny } = archPoint(jaw, theta);
    a.push(`${(x + nx * d0).toFixed(2)},${(y + ny * d0).toFixed(2)}`);
    b.push(`${(x + nx * d1).toFixed(2)},${(y + ny * d1).toFixed(2)}`);
  }
  return `M${a.join(' L')} L${b.reverse().join(' L')} Z`;
}

/* ------------------------------------------------------------------ *
 * Defs: gradient men sứ, nướu, xương
 * ------------------------------------------------------------------ */
function ArchDefs({ uid }: { uid: string }) {
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute' }}>
      <defs>
        <radialGradient id={`${uid}-enamel`} cx="0.42" cy="0.72" r="0.8">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.26" stopColor="#FFFDF9" />
          <stop offset="0.58" stopColor="#FAF2E2" />
          <stop offset="0.85" stopColor="#EFE0C4" />
          <stop offset="1" stopColor="#DCC49B" />
        </radialGradient>
        <linearGradient id={`${uid}-gum`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F9A8D4" />
          <stop offset="0.55" stopColor="#F27BAE" />
          <stop offset="1" stopColor="#E4568C" />
        </linearGradient>
        <linearGradient id={`${uid}-bone`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FDF0CC" />
          <stop offset="1" stopColor="#F3DFAF" />
        </linearGradient>
        <linearGradient id={`${uid}-gloss`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="0.3" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="0.8" stopColor="#FFFFFF" stopOpacity="0.4" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={`${uid}-crown`} cx="0.5" cy="0.72" r="0.82">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.35" stopColor="#F8FAFC" />
          <stop offset="0.72" stopColor="#E8EDF3" />
          <stop offset="1" stopColor="#CBD5E1" />
        </radialGradient>
        <radialGradient id={`${uid}-filling`} cx="0.4" cy="0.34" r="0.66">
          <stop offset="0" stopColor="#E2E8F0" />
          <stop offset="0.45" stopColor="#94A3B8" />
          <stop offset="1" stopColor="#475569" />
        </radialGradient>
        <linearGradient id={`${uid}-collar`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#64748B" />
          <stop offset="0.5" stopColor="#E2E8F0" />
          <stop offset="1" stopColor="#64748B" />
        </linearGradient>
        <filter id={`${uid}-soft`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="1.1" />
        </filter>
        <filter id={`${uid}-toothshadow`} x="-30%" y="-30%" width="170%" height="170%">
          <feDropShadow dx="0" dy="2" stdDeviation="1.6" floodColor="#8A6A3C" floodOpacity="0.3" />
        </filter>
      </defs>
    </svg>
  );
}

/* ------------------------------------------------------------------ *
 * Một răng trên cung
 * ------------------------------------------------------------------ */
function ArchTooth({
  slot,
  condition,
  uid,
  active,
  onClick,
}: {
  slot: Slot;
  condition: ToothCondition;
  uid: string;
  active: boolean;
  onClick: () => void;
}) {
  const t = TOOTH_TRANSFORM[slot.fdi];
  const pathData = t ? TOOTH_PATHS[t.template] : null;
  if (!t || !pathData) return null;

  const m = slot.mirror ? -1 : 1;
  const neckCx = NECK_CX[t.template] ?? 19.8;
  const clipId = `${uid}-k${slot.fdi}`;
  const isImplant = condition === 'IMPLANT';
  const isCrown = condition === 'CROWN';

  // Thứ tự (SVG áp dụng từ phải sang trái):
  //   1. scale(m,1)                  : phản chiếu ngang (m=-1) quanh trục cổ răng
  //   2. translate(-m*neckCx,-NECK_Y): đưa cổ răng về gốc (0,0)
  //   3. scale(TOOTH_SCALE)          : phóng to
  //   4. rotate(rot)                 : xoay để răng vuông góc cung
  //   5. translate(x, y)             : đưa tới vị trí trên cung
  const tf = [
    `translate(${slot.x.toFixed(2)},${slot.y.toFixed(2)})`,
    `rotate(${slot.rot.toFixed(2)})`,
    `scale(${TOOTH_SCALE})`,
    `translate(${(-m * neckCx).toFixed(2)},${-NECK_Y})`,
    `scale(${m},1)`,
  ].join(' ');

  return (
    <g
      transform={tf}
      data-fdi={slot.fdi}
      data-slot-x={slot.x.toFixed(1)}
      data-slot-y={slot.y.toFixed(1)}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      style={{ cursor: 'pointer' }}
      role="img"
      aria-label={`Răng ${slot.fdi}, ${CONDITION_META[condition].label}`}
    >
      <clipPath id={clipId}>
        {/* chỉ giữ phần mào răng (local y > cổ) — chân răng bị nướu che khuất */}
        <rect x="-8" y={NECK_Y - 2} width="70" height="48" />
      </clipPath>

      {active && (
        <rect x="-8" y={NECK_Y - 2} width="70" height="48" rx="6" fill="#22D3EE" opacity="0.18" />
      )}

      {condition === 'MISSING' ? (
        <g clipPath={`url(#${clipId})`}>
          <path d={pathData.base} fill="#E2E8F0" fillOpacity="0.25"
            stroke="#CBD5E1" strokeWidth="0.7" strokeOpacity="0.7" strokeDasharray="2.5 2" />
        </g>
      ) : isImplant ? (
        <g clipPath={`url(#${clipId})`}>
          <path d={pathData.implant.connector} fill={`url(#${uid}-collar)`} stroke="#475569" strokeWidth="0.3" />
          <path d={pathData.base} fill={`url(#${uid}-enamel)`} stroke="#94A3B8" strokeWidth="0.5" strokeLinejoin="round" />
        </g>
      ) : (
        <g clipPath={`url(#${clipId})`} filter={`url(#${uid}-toothshadow)`}>
          <path d={pathData.base} fill={`url(#${uid}-enamel)`}
            stroke="#D6C09A" strokeWidth="0.45" strokeOpacity="0.85" strokeLinejoin="round" />
          {isCrown && (
            <>
              <path d={pathData.base} fill={`url(#${uid}-crown)`} stroke="#CBD5E1" strokeWidth="0.55" strokeLinejoin="round" />
              <path d={pathData.base} fill="none" stroke="#FFFFFF" strokeWidth="0.45" strokeOpacity="0.9" strokeLinejoin="round" />
            </>
          )}
          {condition === 'CARIES' && (
            <g filter={`url(#${uid}-soft)`}>
              <ellipse cx="20" cy="57" rx="7.5" ry="5.5" fill="#EF4444" opacity="0.6" />
              <ellipse cx="11.5" cy="48" rx="4" ry="5.5" fill="#EF4444" opacity="0.5" />
            </g>
          )}
          {condition === 'FILLED' && (
            <ellipse cx="20" cy="53" rx="6.5" ry="7" fill={`url(#${uid}-filling)`}
              stroke="#334155" strokeWidth="0.5" strokeOpacity="0.6" />
          )}
          {pathData.beauty.map((d, i) => (
            <path key={i} d={d} fill="#FFFFFF" opacity={condition === 'NORMAL' ? 0.6 : 0.32} />
          ))}
          <ellipse cx="14.5" cy="50" rx="2.2" ry="7.5" fill={`url(#${uid}-gloss)`} transform="rotate(-5 14.5 50)" opacity="0.8" />
        </g>
      )}
    </g>
  );
}

/* ------------------------------------------------------------------ *
 * Panel giải phẫu mặt cắt (bên cạnh, không phải modal)
 * ------------------------------------------------------------------ */
function AnatomyPanel({ fdi, condition }: { fdi: number; condition: ToothCondition }) {
  const meta = CONDITION_META[condition];
  return (
    <aside className="w-full shrink-0 rounded-2xl border border-neutral-200 bg-white p-4 lg:w-72">
      <div className="mb-3 flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-600 text-sm font-bold text-white">
          {fdi}
        </span>
        <div>
          <p className="text-sm font-semibold text-neutral-800">Răng {fdi}</p>
          <p className="text-xs text-neutral-500">Mặt cắt giải phẫu</p>
        </div>
        <span className="ml-auto flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
          style={{ backgroundColor: meta.color }}>
          {meta.icon} {meta.label}
        </span>
      </div>

      <svg viewBox="0 0 200 220" className="mb-3 w-full rounded-xl bg-gradient-to-b from-cyan-50/60 to-neutral-50">
        {/* xương ổ răng */}
        <path d="M10 150 Q60 138 100 142 Q140 138 190 150 L190 215 L10 215 Z" fill="#FCEFCB" />
        <path d="M10 150 Q60 138 100 142 Q140 138 190 150 L190 162 Q140 150 100 154 Q60 150 10 162 Z" fill="#F3DDA8" />
        {/* nướu */}
        <path d="M18 148 Q50 134 74 140 Q100 146 126 140 Q150 134 182 148 L182 156 Q150 142 126 148 Q100 154 74 148 Q50 142 18 156 Z" fill="#F472B6" />
        {/* chân răng / ngà */}
        <path d="M84 142 L79 74 Q79 66 87 66 L113 66 Q121 66 121 74 L116 142 Z" fill="#EAD7B4" stroke="#CDB68C" strokeWidth="1" />
        {/* tủy răng */}
        <path d="M93 72 Q93 60 100 60 Q107 60 107 72 L107 96 Q107 106 100 106 Q93 106 93 96 Z" fill="#EF4444" opacity="0.92" />
        {/* ngà trong */}
        <ellipse cx="100" cy="78" rx="30" ry="36" fill="#F0DFBE" />
        {/* men răng */}
        <ellipse cx="100" cy="76" rx="26" ry="32" fill="#FFFDF7" stroke="#CDB68C" strokeWidth="1.2" />
        {/* tổn thương nếu có */}
        {condition === 'CARIES' && <circle cx="100" cy="52" r="7" fill="#B91C1C" opacity="0.65" />}
        {condition === 'FILLED' && <circle cx="100" cy="52" r="7" fill="#94A3B8" />}
        {condition === 'CROWN' && <path d="M74 62 Q100 40 126 62 L126 44 Q100 26 74 44 Z" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="1.2" />}
        {condition === 'IMPLANT' && (
          <>
            <rect x="95" y="60" width="10" height="84" rx="3" fill="#94A3B8" />
            <path d="M95 66 h10 M95 76 h10 M95 86 h10 M95 96 h10 M95 106 h10 M95 116 h10 M95 126 h10" stroke="#475569" strokeWidth="1.6" />
          </>
        )}
        {condition === 'MISSING' && (
          <>
            <path d="M74 60 Q100 40 126 60" fill="none" stroke="#94A3B8" strokeWidth="2" strokeDasharray="5 4" />
            <path d="M86 76 L114 112 M114 76 L86 112" stroke="#EF4444" strokeWidth="3" strokeLinecap="round" />
          </>
        )}
      </svg>

      <div className="space-y-1.5">
        {ANATOMY_LAYERS.map((l) => (
          <div key={l.label} className="flex items-start gap-2">
            <span className="mt-0.5 h-3 w-3 shrink-0 rounded-full border border-neutral-300" style={{ backgroundColor: l.color }} />
            <div>
              <p className="text-xs font-semibold text-neutral-700">{l.label}</p>
              <p className="text-[11px] leading-tight text-neutral-500">{l.detail}</p>
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
}

/* ------------------------------------------------------------------ *
 * Component chính
 * ------------------------------------------------------------------ */
interface Props {
  teeth: ToothRecordResponse[];
  onToothClick?: (toothNumber: number) => void;
  readonly?: boolean;
  activeTooth?: number | null;
}

export default function DentalChartV2({
  teeth,
  onToothClick,
  readonly = false,
  activeTooth = null,
}: Props) {
  const uid = `dcv2${useId().replace(/:/g, '')}`;
  const [inspect, setInspect] = useState<number | null>(null);

  const upperTable = useMemo(() => buildArchTable('upper'), []);
  const lowerTable = useMemo(() => buildArchTable('lower'), []);
  const upperSlots = useMemo(() => buildSlots(UPPER_ROW, 'upper', upperTable), [upperTable]);
  const lowerSlots = useMemo(() => buildSlots(LOWER_ROW, 'lower', lowerTable), [lowerTable]);

  const conditionMap = useMemo(
    () => new Map<number, ToothCondition>(teeth.map((t) => [t.toothNumber, t.condition])),
    [teeth]
  );
  const getCondition = (n: number): ToothCondition => conditionMap.get(n) ?? 'NORMAL';
  const abnormalCount = teeth.filter((t) => t.condition !== 'NORMAL').length;

  const shown = inspect ?? activeTooth;

  const handleClick = (fdi: number) => {
    if (readonly) setInspect(fdi);
    else onToothClick?.(fdi);
  };

  const renderArch = (slots: Slot[], jaw: 'upper' | 'lower') => (
    <g>
      {/* xương ổ răng — dải bao phía trong nướu */}
      <path d={archBand(jaw, BONE_INNER, GUM_INNER)} fill={`url(#${uid}-bone)`} />
      {/* răng */}
      {slots.map((s) => (
        <ArchTooth
          key={s.fdi}
          slot={s}
          condition={getCondition(s.fdi)}
          uid={uid}
          active={shown === s.fdi}
          onClick={() => handleClick(s.fdi)}
        />
      ))}
      {/* dải nướu liền mạch — vẽ sau răng để ôm cổ */}
      <path d={archBand(jaw, GUM_INNER, GUM_OUTER)} fill={`url(#${uid}-gum)`} />
      {/* nhú nướu interdental */}
      {slots.slice(0, -1).map((s, i) => {
        const n = slots[i + 1];
        const mx = (s.x + n.x) / 2;
        const my = (s.y + n.y) / 2;
        return (
          <circle
            key={`p${s.fdi}`}
            cx={mx - n.nx * GUM_H * 0.28}
            cy={my - n.ny * GUM_H * 0.28}
            r="5"
            fill="#E4568C"
            opacity="0.9"
          />
        );
      })}
    </g>
  );

  /** Badge marker: đặt trên mào răng, luôn thẳng đứng */
  const renderBadges = (slots: Slot[]) => slots.map((s) => {
    const condition = getCondition(s.fdi);
    if (condition === 'NORMAL') return null;
    const t = TOOTH_TRANSFORM[s.fdi];
    const tip = TIP_Y[t?.template ?? 11] ?? 65.5;
    // slot.x/y là vị trí CỔ răng → mào nằm xa hơn theo hướng (nx, ny)
    const dist = (tip - NECK_Y) * TOOTH_SCALE;
    const bx = s.x + s.nx * dist;
    const by = s.y + s.ny * dist;
    const meta = CONDITION_META[condition];
    return (
      <g key={`b${s.fdi}`} onClick={(e) => { e.stopPropagation(); handleClick(s.fdi); }} style={{ cursor: 'pointer' }}>
        <circle cx={bx} cy={by} r="10" fill={meta.color} stroke="#FFFFFF" strokeWidth="2.5" />
        <text x={bx} y={by + 4.2} textAnchor="middle" fontSize="12" fontWeight="700" fill="#FFFFFF">{meta.icon}</text>
      </g>
    );
  });

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <div className="min-w-0 flex-1 rounded-2xl border border-neutral-200 bg-white p-3 sm:p-5">
        {/* Header */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-neutral-800 sm:text-lg">Sơ đồ Răng</h2>
              <span className="rounded-md bg-cyan-100 px-2 py-0.5 text-[10px] font-bold text-cyan-700">V2 ARCH</span>
            </div>
            <p className="mt-0.5 text-xs text-neutral-500">
              {readonly ? 'Nhấp vào răng để xem giải phẫu chi tiết.' : 'Nhấp vào răng để ghi nhận tình trạng.'}
            </p>
          </div>
          {abnormalCount > 0 && (
            <span className="rounded-full border border-cyan-200 bg-cyan-50 px-3 py-1 text-xs font-semibold text-cyan-700">
              {abnormalCount} răng có ghi nhận
            </span>
          )}
        </div>

        <ArchDefs uid={uid} />

        <svg viewBox={`0 0 ${VB_W} ${VB_H}`} className="w-full select-none" role="img" aria-label="Sơ đồ cung hàm">
          <rect x="0" y="0" width={VB_W} height={VB_H} fill="#FAFAF9" rx="12" />

          {/* khoang miệng */}
          <ellipse cx={ARCH_CX} cy={(Y_UPPER + Y_LOWER) / 2}
            rx={ARCH_RX * 0.92} ry={(Y_LOWER - Y_UPPER) / 2 - 10}
            fill="#7C2D3E" opacity="0.06" />

          {/* hàm trên */}
          {renderArch(upperSlots, 'upper')}
          {renderBadges(upperSlots)}

          {/* hàm dưới */}
          {renderArch(lowerSlots, 'lower')}
          {renderBadges(lowerSlots)}
        </svg>

        {/* Chú giải */}
        <div className="mt-3 border-t border-neutral-100 pt-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-neutral-400">Chú giải</p>
          <div className="flex flex-wrap gap-2">
            {(Object.entries(CONDITION_META) as [ToothCondition, typeof CONDITION_META[ToothCondition]][]).map(
              ([key, meta]) => (
                <span key={key} className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2.5 py-1 text-xs font-semibold text-neutral-600">
                  <span className="flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold text-white"
                    style={{ backgroundColor: meta.color }}>
                    {meta.icon}
                  </span>
                  {meta.label}
                </span>
              )
            )}
          </div>
        </div>
      </div>

      {shown !== null && (
        <AnatomyPanel fdi={shown} condition={getCondition(shown)} />
      )}
    </div>
  );
}
