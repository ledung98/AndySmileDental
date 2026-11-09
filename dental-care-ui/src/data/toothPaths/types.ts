/**
 * types.ts
 * Kiểu dữ liệu dùng chung cho tất cả template răng SVG.
 */

export type ToothTemplate = 11 | 13 | 14 | 16;

export interface ToothPathData {
  viewBox: string;
  base: string;
  beauty: string[];
  boneBase: string;
  gumBase: string;
  /** Tủy răng khỏe mạnh — luôn hiển thị, ẩn khi viêm tủy. Extract từ #tooth-healthy-pulp trong 11.svg */
  pulp: string;
  /** Path trụ implant: thân vít (base) + các chi tiết phụ. Dùng chung tọa độ cho cả 4 template */
  implant: { base: string; connector: string; bar: string; locatorScrew: string };
}

export interface ToothTransform {
  template: ToothTemplate;
  rotate: 0 | 180;
  mirrorY: boolean;
}
