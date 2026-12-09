// Hình vẽ SVG của các theme, dựng sẵn thành chuỗi tĩnh (không chứa dữ liệu người dùng) để nhúng vào component.
// Bản mẫu gốc: doc/ke-hoach/public-redesign/landing-v3/theme-demo.html

// Một bông hoa 5 cánh dùng lại nhiều lần bằng thẻ use
const flower = (id: string, petal: string, edge: string, mid: string) =>
  `<symbol id="${id}" viewBox="-14 -14 28 28"><g fill="${petal}" stroke="${edge}" stroke-width=".8">${[0, 72, 144, 216, 288]
    .map((a) => `<circle cx="0" cy="-7.5" r="6.2" transform="rotate(${a})"/>`)
    .join("")}</g><circle r="3.4" fill="${mid}"/><g stroke="${mid}" stroke-width=".7">${[0, 60, 120, 180, 240, 300]
    .map((a) => `<line x1="0" y1="0" x2="0" y2="-5.4" transform="rotate(${a})"/>`)
    .join("")}</g></symbol>`;

// Khai báo hoa mai (vàng) và hoa đào (hồng), đặt trong một svg ẩn
export const FLOWER_DEFS = `<defs>${flower("fx-mai", "#FBCB2B", "#E59A0C", "#D9770A")}${flower("fx-dao", "#F9A8C4", "#E0558C", "#C2255C")}</defs>`;

// Cành hoa: đường cành nâu cộng các bông hoa tại những điểm [x, y, kích thước]
export function branchSvg(symbol: "fx-mai" | "fx-dao", points: number[][], w: number, h: number, mirror = false): string {
  const flowers = points
    .map(([x, y, s], i) => `<use href="#${symbol}" x="${x - s / 2}" y="${y - s / 2}" width="${s}" height="${s}" transform="rotate(${i * 37} ${x} ${y})"/>`)
    .join("");
  return `<svg width="${w}" height="${h}" viewBox="0 0 330 190"${mirror ? ' style="transform:scaleX(-1)"' : ""}><path d="M330 22C270 30 215 52 168 98S92 170 40 186" fill="none" stroke="#6B4423" stroke-width="7" stroke-linecap="round"/><path d="M240 40C226 70 222 98 206 128M176 92C150 98 128 92 108 70M120 150c-10-22-8-40 6-62" fill="none" stroke="#6B4423" stroke-width="4" stroke-linecap="round"/>${flowers}</svg>`;
}

export const MAI_POINTS = [[300, 26, 34], [262, 44, 30], [228, 58, 36], [214, 118, 30], [206, 132, 26], [186, 88, 34], [150, 102, 28], [128, 80, 32], [110, 70, 26], [134, 120, 30], [100, 146, 28], [64, 176, 26], [240, 102, 24], [170, 128, 22]];
export const DAO_POINTS = [[300, 26, 36], [262, 44, 32], [228, 58, 38], [214, 118, 32], [186, 88, 36], [150, 102, 30], [128, 80, 34], [240, 102, 26], [110, 70, 28]];

// Đèn lồng đỏ, ánh sáng bên trong nhấp nháy (lớp fx-lg), mỗi đèn mang một chữ của lời chúc
export function lanternSvg(w: number, word: string): string {
  return `<svg width="${w}" height="${w * 1.9}" viewBox="0 0 60 114"><line x1="30" y1="0" x2="30" y2="22" stroke="#C9A14A" stroke-width="2"/><rect x="21" y="20" width="18" height="6" rx="2" fill="#E8B64A"/><ellipse cx="30" cy="52" rx="26" ry="27" fill="#D8232F"/><ellipse cx="30" cy="52" rx="15" ry="27" fill="#EA3B45" opacity=".55"/><ellipse class="fx-lg" cx="30" cy="52" rx="22" ry="23" fill="#FFB347"/><path d="M30 25v54M10 33c6 12 6 32 0 38M50 33c-6 12-6 32 0 38" stroke="#B3151F" stroke-width="1.3" fill="none"/><text x="30" y="57" text-anchor="middle" font-size="13" font-weight="700" fill="#FFF3C4" stroke="#8E0F18" stroke-width="2.4" paint-order="stroke" stroke-linejoin="round" font-family="Be Vietnam Pro,sans-serif">${word}</text><rect x="21" y="77" width="18" height="6" rx="2" fill="#E8B64A"/><g stroke="#E8B64A" stroke-width="1.8"><line x1="25" y1="83" x2="24" y2="108"/><line x1="30" y1="83" x2="30" y2="112"/><line x1="35" y1="83" x2="36" y2="108"/></g></svg>`;
}

// Bao lì xì: nắp trên (fx-of) lật lên và tấm thẻ (fx-cd) trượt ra khi mở; txt là chữ trên tấm thẻ
export function envelopeSvg(txt: string): string {
  return `<svg viewBox="0 0 64 84"><rect x="4" y="18" width="56" height="62" rx="6" fill="#A3111B"/><path class="fx-of" d="M4 18L60 18L32 -8Z" fill="#8A0E17"/><g class="fx-cd"><rect x="12" y="24" width="40" height="46" rx="4" fill="#FFF3CC" stroke="#E8B64A" stroke-width="1.5"/><text x="32" y="46" text-anchor="middle" font-size="14" font-weight="700" fill="#C21E2B" font-family="Be Vietnam Pro,sans-serif">${txt}</text><text x="32" y="60" text-anchor="middle" font-size="7.5" fill="#9E1621" font-family="Be Vietnam Pro,sans-serif">ƯU ĐÃI</text></g><path d="M4 34L32 54L60 34V74a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6Z" fill="#D8232F"/><path d="M4 34L32 54L60 34" stroke="#E8B64A" stroke-width="1.6" fill="none"/><path class="fx-cf" d="M4 18L60 18L32 50Z" fill="#E53945"/><g class="fx-sl"><circle cx="32" cy="40" r="9" fill="#F2B632" stroke="#C98A12" stroke-width="1"/><text x="32" y="45" text-anchor="middle" font-size="12" font-weight="700" fill="#9E1621" font-family="serif">福</text></g></svg>`;
}

// Một con tuần lộc; lead = true thì mũi đỏ phát sáng
const deer = (x: number, y: number, s: number, lead: boolean) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-16 8L-38 20M-8 10L-24 28M14 10L36 14M20 8L44 24" stroke="#7A4A2A" stroke-width="4.5" stroke-linecap="round" fill="none"/><ellipse rx="27" ry="12" fill="#A87444"/><ellipse cx="-4" cy="4" rx="19" ry="6" fill="#C69868" opacity=".65"/><circle cx="-29" cy="-4" r="4.2" fill="#fff"/><path d="M18 -6L34 -24" stroke="#A87444" stroke-width="10" stroke-linecap="round"/><path d="M14 -4q6 6 12 -2" stroke="#C21E2B" stroke-width="3" fill="none"/><ellipse cx="40" cy="-26" rx="11" ry="7.5" fill="#A87444" transform="rotate(-20 40 -26)"/><circle cx="50.5" cy="-24" r="3.8" fill="${lead ? "#FF3B30" : "#3A2515"}"${lead ? ' class="fx-nose"' : ""}/><circle cx="38" cy="-28.5" r="1.6" fill="#1b1b1b"/><path d="M33 -31q-3 -16 5 -24M37.5 -42q6 -2 8 -9M34 -34q10 -10 20 -10" stroke="#6B4423" stroke-width="2.8" fill="none" stroke-linecap="round"/></g>`;

// Hộp quà: nắp (fx-lid) bật lên và tấm thẻ ưu đãi (fx-cd) trượt ra khi mở; body và ribbon là màu hộp và nơ
export function giftSvg(txt: string, body: string, ribbon: string): string {
  return `<svg viewBox="0 0 64 84"><g class="fx-cd"><rect x="14" y="30" width="36" height="40" rx="4" fill="#FFF3CC" stroke="#E8B64A" stroke-width="1.5"/><text x="32" y="50" text-anchor="middle" font-size="13" font-weight="700" fill="#C21E2B" font-family="Be Vietnam Pro,sans-serif">${txt}</text><text x="32" y="62" text-anchor="middle" font-size="7" fill="#9E1621" font-family="Be Vietnam Pro,sans-serif">ƯU ĐÃI</text></g><rect x="8" y="44" width="48" height="36" rx="4" fill="${body}"/><rect x="28" y="44" width="8" height="36" fill="${ribbon}"/><g class="fx-lid"><rect x="4" y="32" width="56" height="14" rx="4" fill="${body}" stroke="rgba(0,0,0,.12)"/><rect x="28" y="32" width="8" height="14" fill="${ribbon}"/><path d="M32 32C22 20 14 22 18 28C21 32 29 32 32 32ZM32 32C42 20 50 22 46 28C43 32 35 32 32 32Z" fill="${ribbon}"/><circle cx="32" cy="32" r="3.2" fill="${ribbon}" stroke="rgba(0,0,0,.15)"/></g></svg>`;
}

// Sao vàng bốn cánh lấp lánh sau đuôi dải chữ
const star4 = (x: number, y: number, r: number, d: number) =>
  `<path class="fx-trail" style="animation-delay:${d}s" d="M${x} ${y - r}L${x + r * 0.28} ${y - r * 0.28}L${x + r} ${y}L${x + r * 0.28} ${y + r * 0.28}L${x} ${y + r}L${x - r * 0.28} ${y + r * 0.28}L${x - r} ${y}L${x - r * 0.28} ${y - r * 0.28}Z" fill="#F5C24B"/>`;

// Câu chữ trên dải cờ Santa kéo theo. Đổi câu ở đây; giữ ngắn để đọc kịp khi bay qua
export const SANTA_SLOGAN = "Đến ngay AndySmile, quà đang chờ bạn!";

// Dải cờ đuôi én phía sau xe, vẫy nhẹ (fx-flag)
const FLAG = `<path d="M-14 70Q0 76 16 86" stroke="#7A4A2A" stroke-width="2" fill="none"/><g class="fx-flag"><path d="M-14 52L-540 52L-514 76L-540 100L-14 100Z" fill="#C8312B" stroke="#E8B64A" stroke-width="3" stroke-linejoin="round"/><path d="M-20 58L-512 58M-20 94L-512 94" stroke="#E8B64A" stroke-width="1.2" opacity=".7"/><text x="-270" y="84" text-anchor="middle" font-size="23" font-weight="600" fill="#fff" font-family="Be Vietnam Pro,sans-serif">${SANTA_SLOGAN}</text></g>`;

// Ông già Noel trên xe trượt tuyết, ba con tuần lộc kéo phía trước, dải chữ kéo phía sau, quay mặt sang phải
export const SANTA_SVG = `<svg viewBox="-620 0 1090 150">${star4(-575, 62, 7, 0)}${star4(-590, 84, 5, 0.35)}${star4(-560, 96, 4, 0.7)}${star4(-600, 48, 4.5, 0.2)}${FLAG}<path d="M150 56Q190 70 230 70M236 70Q280 62 322 64" stroke="#7A4A2A" stroke-width="1.8" fill="none"/><path d="M10 100Q6 114 24 114H128Q142 114 137 100" stroke="#C9A14A" stroke-width="4.5" fill="none" stroke-linecap="round"/><path d="M40 114V98M104 114V98" stroke="#C9A14A" stroke-width="3.5"/><path d="M26 58Q22 26 46 22Q70 26 66 58Z" fill="#8E5A2B"/><path d="M40 24Q46 14 52 24" stroke="#E8B64A" stroke-width="3" fill="none"/><rect x="68" y="40" width="20" height="20" rx="2" fill="#1F8A4C"/><path d="M78 40v20M68 50h20" stroke="#FFD25A" stroke-width="3"/><path d="M18 98Q14 62 36 58H118Q134 58 136 74Q136 92 118 98Z" fill="#C8312B"/><path d="M22 84H130" stroke="#E8B64A" stroke-width="3.2"/><path d="M26 66Q60 62 100 66" stroke="#E8574F" stroke-width="3" fill="none" opacity=".7"/><ellipse cx="100" cy="48" rx="15" ry="17" fill="#D63A33"/><path d="M85 52H115" stroke="#222" stroke-width="3"/><rect x="97" y="49" width="6" height="6" fill="#E8B64A"/><path d="M110 44L150 56" stroke="#D63A33" stroke-width="6" stroke-linecap="round"/><circle cx="152" cy="56" r="3.4" fill="#fff"/><circle cx="104" cy="26" r="9" fill="#F5C9A6"/><path d="M94 28Q104 52 114 28Q104 36 94 28Z" fill="#fff"/><circle cx="108" cy="25" r="1.4" fill="#222"/><path d="M94 22Q104 -2 121 12Q114 8 114 22Z" fill="#D63A33"/><rect x="94" y="19" width="22" height="6" rx="3" fill="#fff"/><circle cx="122" cy="13" r="4" fill="#fff"/>${deer(238, 76, 0.95, false)}${deer(332, 70, 1, false)}${deer(424, 66, 1.05, true)}</svg>`;
