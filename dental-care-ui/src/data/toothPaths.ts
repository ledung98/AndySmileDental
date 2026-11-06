/**
 * toothPaths.ts
 * Entry point cho SVG path data của 4 template răng.
 * Path data thực tế tách ra file riêng để giảm kích thước từng file:
 *   - toothShared.ts     : IMPLANT_PATHS, SHARED_PULP (dùng chung cả 4 template)
 *   - toothTemplate11.ts : Central Incisor (11, 12, 21, 22, 31, 32, 41, 42)
 *   - toothTemplate13.ts : Canine          (13, 23, 33, 43)
 *   - toothTemplate14.ts : First Premolar  (14, 15, 24, 25, 34, 35, 44, 45)
 *   - toothTemplate16.ts : First Molar     (16-18, 26-28, 36-38, 46-48)
 *
 * Nguồn gốc: extract từ React-Advanced-Odontogram-main/src/assets/teeth-svgs/
 * Logic 32 răng: áp CSS transform (rotate + scaleX) lên 4 template, không copy SVG file.
 */

import template11 from './toothTemplate11';
import template13 from './toothTemplate13';
import template14 from './toothTemplate14';
import template16 from './toothTemplate16';

export type ToothTemplate = 11 | 13 | 14 | 16;

/** Dữ liệu mặt nhai (occlusal view) — chỉ có ở răng premolar (14) và molar (16) */
export interface OcclusalData {
  /** viewBox của file *_occl.svg, khác viewBox thân răng */
  viewBox: string;
  /** Nền mặt nhai (background-cusp) */
  background: string;
  /** Các múi răng (cusps group) — mảng các path */
  cusps: string[];
  /** Các đường rãnh (fissure group) — mảng các path stroke */
  fissures: string[];
  /** Bone/gum của occlusal */
  boneBase: string;
  gumTop: string;
  gumBottom: string;
}

export interface ToothPathData {
  viewBox: string;
  base: string;
  beauty: string[];
  boneBase: string;
  gumBase: string;
  /** Tủy răng khỏe mạnh. Luôn hiển thị, ẩn khi viêm tủy */
  pulp: string;
  /** Path trụ implant: thân vít (base) + các chi tiết phụ */
  implant: { base: string; connector: string; bar: string; locatorScrew: string };
  /** Mặt nhai nhìn từ trên — chỉ có ở template 14 và 16, undefined với 11 và 13 */
  occlusal?: OcclusalData;
}

export const TOOTH_PATHS: Record<ToothTemplate, ToothPathData> = {
  11: template11,
  13: template13,
  14: template14,
  16: template16,
};

/**
 * Mapping FDI → template + transform.
 * Logic 4 góc phần tư:
 * - Góc 1 (hàm trên phải, 1x): rotate=0, mirrorY=false
 * - Góc 2 (hàm trên trái, 2x): rotate=0, mirrorY=true
 * - Góc 3 (hàm dưới trái, 3x): rotate=180, mirrorY=true
 * - Góc 4 (hàm dưới phải, 4x): rotate=180, mirrorY=false
 */
export interface ToothTransform {
  template: ToothTemplate;
  rotate: 0 | 180;
  mirrorY: boolean;
}

export const TOOTH_TRANSFORM: Record<number, ToothTransform> = {
  // Template 11 — răng cửa
  11: { template: 11, rotate: 0,   mirrorY: false },
  12: { template: 11, rotate: 0,   mirrorY: false },
  21: { template: 11, rotate: 0,   mirrorY: true  },
  22: { template: 11, rotate: 0,   mirrorY: true  },
  31: { template: 11, rotate: 180, mirrorY: false },
  32: { template: 11, rotate: 180, mirrorY: false },
  41: { template: 11, rotate: 180, mirrorY: true  },
  42: { template: 11, rotate: 180, mirrorY: true  },

  // Template 13 — răng nanh
  13: { template: 13, rotate: 0,   mirrorY: false },
  23: { template: 13, rotate: 0,   mirrorY: true  },
  33: { template: 13, rotate: 180, mirrorY: false },
  43: { template: 13, rotate: 180, mirrorY: true  },

  // Template 14 — răng premolar
  14: { template: 14, rotate: 0,   mirrorY: false },
  15: { template: 14, rotate: 0,   mirrorY: false },
  24: { template: 14, rotate: 0,   mirrorY: true  },
  25: { template: 14, rotate: 0,   mirrorY: true  },
  34: { template: 14, rotate: 180, mirrorY: false },
  35: { template: 14, rotate: 180, mirrorY: false },
  44: { template: 14, rotate: 180, mirrorY: true  },
  45: { template: 14, rotate: 180, mirrorY: true  },

  // Template 16 — răng molar
  16: { template: 16, rotate: 0,   mirrorY: false },
  17: { template: 16, rotate: 0,   mirrorY: false },
  18: { template: 16, rotate: 0,   mirrorY: false },
  26: { template: 16, rotate: 0,   mirrorY: true  },
  27: { template: 16, rotate: 0,   mirrorY: true  },
  28: { template: 16, rotate: 0,   mirrorY: true  },
  36: { template: 16, rotate: 180, mirrorY: false },
  37: { template: 16, rotate: 180, mirrorY: false },
  38: { template: 16, rotate: 180, mirrorY: false },
  46: { template: 16, rotate: 180, mirrorY: true  },
  47: { template: 16, rotate: 180, mirrorY: true  },
  48: { template: 16, rotate: 180, mirrorY: true  },
};

/**
 * Tính CSS transform string cho SVG dựa trên rotate và mirrorY.
 * Transform origin là center, áp trực tiếp lên thẻ <svg>.
 */
export function getToothTransform(fdi: number): string {
  const t = TOOTH_TRANSFORM[fdi];
  if (!t) return '';
  const transforms: string[] = [];
  if (t.rotate === 180) transforms.push('rotate(180deg)');
  if (t.mirrorY) transforms.push('scaleX(-1)');
  return transforms.join(' ');
}
