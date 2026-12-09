// Hạt rơi trên toàn trang: tuyết tinh thể cho Giáng sinh, cánh hoa mai và hoa đào cho Tết, cộng pháo hoa nổ bất chợt (Tết).
// Vẽ bằng một canvas cố định, không bắt chuột. Tự dừng khi tab bị ẩn, khi tắt hiệu ứng hoặc khi máy bật giảm chuyển động.
import { useEffect, useRef } from "react";
import type { LandingThemeName } from "../../../../types/landingTheme";
import { useReducedMotion } from "../useMedia";

interface Props {
  theme: LandingThemeName;
  fall: boolean;
  density: number;
  // Pháo hoa thỉnh thoảng nổ trên màn hình (chỉ Tết, thuộc nhóm trang trí)
  fireworks?: boolean;
}

interface Particle {
  x: number; y: number;
  ph: number; sw: number;
  rot: number; vr: number;
  vy: number; s: number; a: number;
  sprite: HTMLCanvasElement;
  flake: boolean;
  flip: number;
}

// Tạo một sprite vuông cạnh 2s, gốc tọa độ ở giữa
function makeSprite(draw: (g: CanvasRenderingContext2D, s: number) => void, s: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = s * 2;
  const g = c.getContext("2d")!;
  g.translate(s, s);
  draw(g, s);
  return c;
}

// Bông hoa 5 cánh nhìn từ trên xuống
const flowerSprite = (fill: string, edge: string) =>
  makeSprite((g, s) => {
    const r = s * 0.34;
    g.fillStyle = fill; g.strokeStyle = edge; g.lineWidth = 1.2;
    for (let i = 0; i < 5; i++) {
      g.save(); g.rotate((i * Math.PI * 2) / 5);
      g.beginPath(); g.arc(0, -r * 1.1, r, 0, 7); g.fill(); g.stroke();
      g.restore();
    }
    g.fillStyle = edge; g.beginPath(); g.arc(0, 0, r * 0.45, 0, 7); g.fill();
  }, 32);

// Một cánh hoa rời
const petalSprite = (fill: string, edge: string) =>
  makeSprite((g, s) => {
    g.fillStyle = fill; g.strokeStyle = edge; g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, -s * 0.6);
    g.bezierCurveTo(s * 0.5, -s * 0.35, s * 0.4, s * 0.35, 0, s * 0.6);
    g.bezierCurveTo(-s * 0.4, s * 0.35, -s * 0.5, -s * 0.35, 0, -s * 0.6);
    g.fill(); g.stroke();
  }, 22);

// Bông tuyết tinh thể 6 cánh, nhánh phụ theo danh sách [vị trí, độ dài]. Viền xanh băng để nhìn rõ trên nền trắng
const crystalSprite = (branches: number[][]) =>
  makeSprite((g, s) => {
    g.lineCap = "round";
    g.strokeStyle = "rgba(95,160,215,.95)";
    g.shadowColor = "rgba(255,255,255,1)"; g.shadowBlur = 4;
    for (let i = 0; i < 6; i++) {
      g.save(); g.rotate((i * Math.PI) / 3);
      g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -s * 0.86); g.stroke();
      g.lineWidth = 1.5;
      for (const [p, l] of branches) {
        g.beginPath();
        g.moveTo(0, -s * p); g.lineTo(-s * l * 0.7, -s * (p + l * 0.7));
        g.moveTo(0, -s * p); g.lineTo(s * l * 0.7, -s * (p + l * 0.7));
        g.stroke();
      }
      g.fillStyle = "#fff"; g.beginPath(); g.arc(0, -s * 0.86, 1.8, 0, 7); g.fill();
      g.restore();
    }
    g.fillStyle = "rgba(255,255,255,.95)";
    g.beginPath();
    for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; g.lineTo(Math.cos(a) * s * 0.14, Math.sin(a) * s * 0.14); }
    g.fill();
  }, 32);

// Hạt tuyết mềm, có viền xanh nhạt
const dotSprite = () =>
  makeSprite((g, s) => {
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, s);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.6, "rgba(255,255,255,.95)");
    gr.addColorStop(0.82, "rgba(150,196,236,.6)");
    gr.addColorStop(1, "rgba(150,196,236,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, s, 0, 7); g.fill();
  }, 20);

interface Rocket { x: number; y: number; vy: number; ty: number; color: string }
interface Spark { x: number; y: number; px: number; py: number; vx: number; vy: number; life: number; max: number; color: string; size: number }
interface Flash { x: number; y: number; t: number; color: string }

// Pháo hoa dùng bảng màu riêng, khác hẳn màu hoa mai hoa đào đang rơi để không bị chìm.
// Màu bão hòa cao, mỗi chùm gồm hai màu tương phản để nổi trên nền trang sáng.
const FW_COLORS = [["#FF1F6B", "#FFB000"], ["#7B2FF7", "#00B8FF"], ["#00B060", "#FFD400"], ["#FF3B30", "#0A84FF"], ["#0A84FF", "#FF2D95"], ["#FF6A00", "#7B2FF7"]];

export default function ThemeParticles({ theme, fall, density, fireworks = false }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const cv = ref.current;
    if (!cv || theme === "default" || (!fall && !fireworks) || reduced) return;
    const cx = cv.getContext("2d")!;
    const xmas = theme === "christmas";

    const flakes = [crystalSprite([[0.45, 0.3], [0.68, 0.2]]), crystalSprite([[0.55, 0.34]]), crystalSprite([[0.3, 0.22], [0.55, 0.28], [0.72, 0.16]])];
    const dot = dotSprite();
    const petals = [
      [flowerSprite("#FBCB2B", "#D9770A"), petalSprite("#FBD34D", "#E59A0C")],
      [flowerSprite("#F9A8C4", "#C2255C"), petalSprite("#FBC2D6", "#E0558C")],
    ];

    let W = 0, H = 0, raf = 0, last = 0;
    let parts: Particle[] = [];
    // Pháo hoa: tên lửa bay lên, nổ thành tia, vệt sáng loé; lịch phóng cách nhau 8 đến 15 giây
    const rockets: Rocket[] = [];
    let sparks: Spark[] = [];
    const flashes: Flash[] = [];
    const queue: number[] = [];
    let nextLaunch = performance.now() + 3500 + Math.random() * 3000;
    let veil = 0;

    // Tạo một hạt mới; init = true thì rải khắp màn hình, ngược lại bắt đầu từ mép trên
    const make = (init: boolean): Particle => {
      const z = Math.random();
      const base = {
        x: Math.random() * W, y: init ? Math.random() * H : -30,
        ph: Math.random() * 6.28, sw: 0.6 + Math.random() * 1.2,
        rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 1.6, flip: Math.random() * 6.28,
      };
      if (xmas) {
        if (Math.random() < 0.42) {
          return { ...base, flake: true, s: 9 + z * 9, vy: 26 + z * 38, sprite: flakes[Math.floor(Math.random() * 3)], a: 0.9, vr: (Math.random() - 0.5) * 1.1 };
        }
        return { ...base, flake: false, s: 2.5 + z * 5.5, vy: 30 + z * 62, sprite: dot, a: 0.6 + z * 0.35 };
      }
      const set = petals[Math.random() < 0.5 ? 0 : 1];
      return { ...base, flake: false, s: 10 + z * 14, vy: 34 + z * 52, sprite: set[Math.random() < 0.55 ? 0 : 1], a: 0.9 };
    };

    // Phóng một tên lửa từ đáy lên tới độ cao ngẫu nhiên ở nửa trên màn hình
    const launch = () => {
      const pair = FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)];
      rockets.push({ x: W * (0.12 + Math.random() * 0.76), y: H + 10, vy: -(520 + Math.random() * 120), ty: H * (0.1 + Math.random() * 0.32), color: pair[0] });
    };

    // Nổ thành chùm tia, một phần ba số lần nổ thành vòng tròn đều
    const burst = (x: number, y: number) => {
      const pair = FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)];
      const n = 80 + Math.floor(Math.random() * 40);
      const ring = Math.random() < 0.35;
      for (let i = 0; i < n; i++) {
        const a = ring ? (i / n) * Math.PI * 2 : Math.random() * Math.PI * 2;
        const sp = ring ? 200 : 70 + Math.random() * 230;
        sparks.push({ x, y, px: x, py: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: 1.5 + Math.random() * 0.9, color: pair[i % 2], size: 2.6 + Math.random() * 1.8 });
      }
      flashes.push({ x, y, t: 0, color: pair[0] });
    };

    // Cập nhật và vẽ toàn bộ pháo hoa trong một khung hình
    const drawFireworks = (dt: number, now: number) => {
      if (fireworks && now >= nextLaunch) {
        // 40% số lần bắn liền 2 đến 3 quả cách nhau chút, còn lại bắn một quả
        const volley = Math.random() < 0.4 ? 2 + Math.floor(Math.random() * 2) : 1;
        for (let k = 0; k < volley; k++) queue.push(now + k * 450);
        nextLaunch = now + 8000 + Math.random() * 7000;
      }
      while (queue.length && queue[0] <= now) { queue.shift(); launch(); }

      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.y += r.vy * dt;
        cx.lineCap = "round"; cx.strokeStyle = r.color;
        cx.globalAlpha = 0.3; cx.lineWidth = 7; cx.beginPath(); cx.moveTo(r.x, r.y); cx.lineTo(r.x, r.y + 26); cx.stroke();
        cx.globalAlpha = 0.95; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(r.x, r.y); cx.lineTo(r.x, r.y + 22); cx.stroke();
        if (r.y <= r.ty) { burst(r.x, r.y); rockets.splice(i, 1); }
      }
      // Phủ một lớp tối rất nhẹ khi có chùm đang nổ để màu bật lên như pháo đêm; lớp này tắt dần mượt
      veil += ((sparks.length > 20 ? 0.06 : 0) - veil) * Math.min(1, dt * 4);
      if (veil > 0.002) { cx.globalAlpha = veil; cx.fillStyle = "#14102B"; cx.fillRect(0, 0, W, H); }
      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i];
        f.t += dt;
        if (f.t > 0.4) { flashes.splice(i, 1); continue; }
        const g = cx.createRadialGradient(f.x, f.y, 0, f.x, f.y, 120);
        g.addColorStop(0, "#fff"); g.addColorStop(0.25, f.color); g.addColorStop(1, "rgba(255,255,255,0)");
        cx.globalAlpha = 0.55 * (1 - f.t / 0.4); cx.fillStyle = g;
        cx.beginPath(); cx.arc(f.x, f.y, 120, 0, 7); cx.fill();
      }
      sparks = sparks.filter((p) => p.life < p.max);
      for (const p of sparks) {
        p.life += dt;
        p.px = p.x; p.py = p.y;
        p.vx *= 1 - 1.1 * dt; p.vy = p.vy * (1 - 1.1 * dt) + 130 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        // Giữ độ sáng lâu rồi tắt nhanh ở cuối
        const a = Math.max(0, 1 - (p.life / p.max) ** 3);
        cx.strokeStyle = p.color; cx.fillStyle = p.color; cx.lineCap = "round";
        // Quầng sáng, vệt đuôi nối vị trí trước và sau, rồi lõi đặc
        cx.globalAlpha = a * 0.2; cx.beginPath(); cx.arc(p.x, p.y, p.size * 2.4, 0, 7); cx.fill();
        cx.globalAlpha = a * 0.9; cx.lineWidth = p.size * 1.3; cx.beginPath(); cx.moveTo(p.px, p.py); cx.lineTo(p.x, p.y); cx.stroke();
        cx.globalAlpha = a; cx.beginPath(); cx.arc(p.x, p.y, p.size, 0, 7); cx.fill();
        cx.globalAlpha = a * 0.9; cx.fillStyle = "#fff"; cx.beginPath(); cx.arc(p.x, p.y, p.size * 0.4, 0, 7); cx.fill();
      }
      cx.globalAlpha = 1;
    };

    // Số hạt theo bề rộng màn hình và mật độ Admin chọn
    const seed = () => {
      if (!fall) { parts = []; return; }
      const n = Math.round(Math.max(14, Math.round(W / (xmas ? 11 : 30))) * (density / 100));
      parts = Array.from({ length: n }, () => make(true));
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth; H = window.innerHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      cx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
    };

    const frame = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
      last = t;
      cx.clearRect(0, 0, W, H);
      for (const p of parts) {
        p.ph += dt * p.sw; p.y += p.vy * dt;
        p.x += Math.sin(p.ph) * (xmas ? 18 : 30) * dt + (xmas ? 4 : 12) * dt;
        p.rot += p.vr * dt;
        if (p.y > H + 30 || p.x > W + 40) Object.assign(p, make(false), { x: Math.random() * W * 1.1 - W * 0.1 });
        cx.globalAlpha = p.a;
        cx.save(); cx.translate(p.x, p.y);
        const s = p.s;
        if (xmas) {
          if (p.flake) cx.rotate(p.rot);
        } else {
          // Cánh hoa xoay và lật như đang rơi trong gió
          p.flip += dt * 2.2;
          cx.rotate(p.rot);
          cx.scale(1, 0.55 + 0.45 * Math.abs(Math.cos(p.flip)));
        }
        cx.drawImage(p.sprite, -s, -s, s * 2, s * 2);
        cx.restore();
      }
      if (fireworks) drawFireworks(dt, t);
      raf = requestAnimationFrame(frame);
    };

    // Tab ẩn thì dừng vẽ, quay lại thì chạy tiếp
    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); }
    };

    resize();
    last = performance.now();
    raf = requestAnimationFrame(frame);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
      cx.clearRect(0, 0, W, H);
    };
  }, [theme, fall, density, fireworks, reduced]);

  if (theme === "default" || (!fall && !fireworks) || reduced) return null;
  return <canvas ref={ref} className="fx-canvas" aria-hidden="true" />;
}
