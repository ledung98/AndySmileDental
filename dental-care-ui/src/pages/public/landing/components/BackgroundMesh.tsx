// ── BackgroundMesh ──
// Nền gradient mesh sống động, fixed toàn trang landing.
// Dùng Canvas 2D API với requestAnimationFrame — không cần WebGL hay Three.js.
// Chỉ import trong LandingPage, không dùng ở trang khác.

import { useEffect, useRef } from "react";

export default function BackgroundMesh() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Resize canvas theo viewport thực tế
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    // Các điểm sáng mesh: vị trí tương đối (0-1), bán kính, màu, tốc độ di chuyển
    // Màu lấy từ token dental-* và accent-* nhưng opacity rất thấp để không cạnh tranh nội dung
    const orbs = [
      { x: 0.15, y: 0.08,  r: 0.48, color: "rgba(12,158,233,0.065)",  speedX: 0.00011, speedY: 0.00007  },
      { x: 0.82, y: 0.22,  r: 0.52, color: "rgba(13,148,136,0.05)",   speedX: -0.00009, speedY: 0.00013  },
      { x: 0.45, y: 0.72,  r: 0.58, color: "rgba(2,132,199,0.06)",    speedX: 0.00008, speedY: -0.00009  },
      { x: 0.88, y: 0.88,  r: 0.4,  color: "rgba(45,212,191,0.045)",  speedX: -0.0001, speedY: -0.00006 },
      { x: 0.3,  y: 0.5,   r: 0.35, color: "rgba(7,89,133,0.04)",     speedX: 0.00007, speedY: 0.0001   },
    ];

    let animId = 0;
    let t = 0;

    // Kiểm tra prefers-reduced-motion — không animate nếu user tắt
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;

      ctx.clearRect(0, 0, w, h);

      orbs.forEach((orb) => {
        // Di chuyển theo sin/cos để tạo chuyển động hữu cơ, không đều đặn
        const offsetX = prefersReducedMotion ? 0 : Math.sin(t * orb.speedX * 900 + orb.x * 6) * 0.13;
        const offsetY = prefersReducedMotion ? 0 : Math.cos(t * orb.speedY * 900 + orb.y * 6) * 0.11;

        const cx = (orb.x + offsetX) * w;
        const cy = (orb.y + offsetY) * h;
        const radius = orb.r * Math.min(w, h);

        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
        grad.addColorStop(0, orb.color);
        grad.addColorStop(1, "rgba(0,0,0,0)");

        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      });

      t += 0.016;
      // Giảm chuyển động: vẽ một khung tĩnh rồi thôi, không giữ vòng lặp chạy nền
      animId = prefersReducedMotion ? 0 : requestAnimationFrame(draw);
    };

    // Tab bị ẩn thì dừng vẽ, quay lại thì vẽ tiếp, đỡ tốn pin và CPU
    const onVisibility = () => {
      cancelAnimationFrame(animId);
      animId = 0;
      if (!document.hidden) draw();
    };
    document.addEventListener("visibilitychange", onVisibility);

    // Đổi kích thước canvas sẽ xoá hình, khi đứng yên phải vẽ lại khung tĩnh
    const onResize = () => {
      resize();
      if (prefersReducedMotion) draw();
    };
    window.removeEventListener("resize", resize);
    window.addEventListener("resize", onResize);

    if (!document.hidden) draw();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        width: "100vw",
        height: "100vh",
        zIndex: 0,
        pointerEvents: "none",
      }}
    />
  );
}
