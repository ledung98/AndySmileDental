import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useLandingTheme } from "../../../pages/public/landing/theme/useLandingTheme";

// Màu nút và hình bên trong theo theme lễ hội Admin chọn. Hiệu ứng ping và rung giữ nguyên ở mọi theme.
interface FabLook { main: string; ping1: string; ping2: string; icon: ReactNode }

const TOOTH_ICON = (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className="w-7 h-7" fill="white">
    <path d="M12 3.5c-1.4 0-2.5.5-3.4 1-.7.4-1.5.6-2.3.5C4.6 4.8 3.3 5.9 3.3 7.8c0 1.5.3 3 .7 4.5.4 1.5.8 3.1 1.1 4.8.2 1.2.4 2.4.9 3.1.4.6.9.9 1.5.9.9 0 1.3-.7 1.6-1.8.3-1.1.5-2.6 1.1-3.9.3-.7.7-1.1 1.2-1.1s.9.4 1.2 1.1c.6 1.3.8 2.8 1.1 3.9.3 1.1.7 1.8 1.6 1.8.6 0 1.1-.3 1.5-.9.5-.7.7-1.9.9-3.1.3-1.7.7-3.3 1.1-4.8.4-1.5.7-3 .7-4.5 0-1.9-1.3-3-3-2.8-.8.1-1.6-.1-2.3-.5-.9-.5-2-1-3.4-1z" />
  </svg>
);

// Hộp quà trắng trên nền đỏ (Giáng sinh)
const GIFT_ICON = (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className="w-7 h-7" fill="white" aria-hidden="true">
    <path d="M20 7h-2.2A3 3 0 0 0 12 4.6 3 3 0 0 0 6.2 7H4a1 1 0 0 0-1 1v3h18V8a1 1 0 0 0-1-1ZM9 7a1 1 0 0 1 0-2c1 0 2 1 2.4 2H9Zm6 0h-2.4C13 6 14 5 15 5a1 1 0 0 1 0 2ZM4 13v6a1 1 0 0 0 1 1h6v-7H4Zm9 0v7h6a1 1 0 0 0 1-1v-6h-7Z" />
  </svg>
);

// Bao lì xì vàng với nút tròn đỏ (Tết)
const LIXI_ICON = (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className="w-7 h-7" aria-hidden="true">
    <rect x="5" y="2.5" width="14" height="19" rx="2.5" fill="#FFD25A" />
    <path d="M5 7.5l7 5 7-5" stroke="#C21E2B" strokeWidth="1.6" fill="none" />
    <circle cx="12" cy="14.2" r="2.4" fill="#C21E2B" />
  </svg>
);

const LOOKS: Record<"default" | "christmas" | "tet", FabLook> = {
  default: { main: "var(--color-dental-600)", ping1: "var(--color-dental-500)", ping2: "var(--color-teal-400)", icon: TOOTH_ICON },
  christmas: { main: "#C8312B", ping1: "#C8312B", ping2: "#F5C24B", icon: GIFT_ICON },
  tet: { main: "#C21E2B", ping1: "#C21E2B", ping2: "#F2B632", icon: LIXI_ICON },
};

export default function FloatingBookingButton() {
  const navigate = useNavigate();
  // Theme lễ hội đổi hình và màu nút; tắt "Trang trí" thì nút giữ hình chiếc răng
  const lt = useLandingTheme();
  const look = LOOKS[lt.deco ? lt.theme : "default"];

  return (
    // Dùng thẻ button để bấm được bằng bàn phím và trình đọc màn hình, hiệu ứng ping giữ nguyên
    <button
      type="button"
      onClick={() => navigate("/booking")}
      className="group fixed right-5 bottom-7 z-50 cursor-pointer select-none flex flex-col items-center border-0 bg-transparent p-0"
      aria-label="Đặt lịch hẹn"
    >
      <style>{`
        /* Rung nhanh: 2.5s/chu kỳ, bắt đầu rung từ 35% */
        @keyframes tooth-wiggle {
          0%, 35%, 100% { transform: rotate(0deg); }
          38% { transform: rotate(-18deg); }
          42% { transform: rotate(15deg); }
          46% { transform: rotate(-12deg); }
          50% { transform: rotate(8deg); }
          54% { transform: rotate(-4deg); }
          57% { transform: rotate(0deg); }
        }
        .tooth-wiggle-auto {
          animation: tooth-wiggle 2.5s ease-in-out infinite;
        }
        .tooth-wiggle-auto:hover {
          animation: tooth-wiggle 0.7s ease-in-out;
        }

        /* Lớp 1 — gần, đậm, nhanh */
        @keyframes ping-1 {
          0%   { transform: scale(1);    opacity: 0.65; }
          70%  { transform: scale(1.7);  opacity: 0; }
          100% { transform: scale(1.7);  opacity: 0; }
        }
        /* Lớp 2 — xa, dùng teal để phân biệt rõ với lớp 1 */
        @keyframes ping-2 {
          0%   { transform: scale(1);    opacity: 0.4; }
          70%  { transform: scale(2.4);  opacity: 0; }
          100% { transform: scale(2.4);  opacity: 0; }
        }
        .ping-layer-1 {
          animation: ping-1 1.3s cubic-bezier(0, 0, 0.2, 1) infinite;
        }
        .ping-layer-2 {
          animation: ping-2 1.3s cubic-bezier(0, 0, 0.2, 1) infinite;
          animation-delay: 0.45s;
        }
      `}</style>

      {/* Wrapper chỉ bao quanh icon — 2 lớp ping tỏa ra từ đây */}
      <div className="relative w-14 h-14 flex items-center justify-center">
        {/* Ping lớp 1 — dental-500 đậm */}
        <span
          className="ping-layer-1 absolute inset-0 rounded-full"
          style={{ background: look.ping1 }}
        />
        {/* Ping lớp 2 — teal-400 để phân biệt màu rõ */}
        <span
          className="ping-layer-2 absolute inset-0 rounded-full"
          style={{ background: look.ping2 }}
        />

        {/* Icon button — chỉ bo tròn icon, không bọc text */}
        <div
          className="tooth-wiggle-auto relative w-14 h-14 rounded-full flex items-center justify-center shadow-lg transition-all duration-200 hover:-translate-y-1 hover:scale-110 hover:shadow-xl"
          style={{
            background: look.main,
            boxShadow: `0 4px 16px 0 color-mix(in srgb, ${look.main} 30%, transparent)`,
          }}
        >
          {look.icon}
        </div>
      </div>

      {/* Label — nền dental-600 đậm, chữ trắng rõ */}
      <div className="mt-1.5">
        <span
          className="text-white text-xs font-semibold tracking-wide leading-none whitespace-nowrap px-3 py-1.5 rounded-full shadow-md block"
          style={{ background: look.main }}
        >
          Đặt lịch hẹn
        </span>
      </div>
    </button>
  );
}
