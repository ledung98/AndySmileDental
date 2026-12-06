// HeroSection.tsx — v4
// Fix: tooltip răng chính chuyển sang bên phải (không đẩy layout)
// Fix: chớp giật dùng delayed-hide pattern (leaveTimer ref)
// Thêm: kích thước lớn hơn, thêm icon răng liên quan phòng khám
import { useState, useEffect, useRef, type KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useSpring, useTransform, motion, AnimatePresence, useReducedMotion } from "framer-motion";
import toothImg from "/pic/63f860e459c178bed398aff5_intro-img.png";
import decor1 from "/pic/63f86569a3a619be7df15c95_intro-decor-01.png";
import decor2 from "/pic/63f86568b2b2b13fbc8031e8_intro-decor-02.png";
import decor3 from "/pic/63f8656959c17852ce98e59a_intro-decor-03.png";
import { useMediaQuery } from "../../../../hooks/useMediaQuery";
import { useBubbleAutoCycle } from "./useBubbleAutoCycle";

interface HeroSectionProps {
  slogan: { line1: string; line2: string };
  sloganPhase: "in" | "out";
  // Số liệu thật lấy từ API công khai; null khi đang tải
  doctorCount: number | null;
  serviceCount: number | null;
}


const MINERAL_BUBBLES = [
  {
    id: "calcium",
    src: decor1,
    alt: "Calcium",
    style: { top: "36%", left: "-4%" },
    imgW: 122, // giảm còn ~60% (203 -> 122) vì bubble khoáng chất che góc quá to
    tooltip: { title: "Calcium", desc: "Xây dựng và duy trì độ cứng của răng, xương hàm." },
    tipDir: "right" as const,
    parallaxFactor: 28,
  },
  {
    id: "phosphorus",
    src: decor2,
    alt: "Phosphorus",
    style: { top: "64%", left: "14%" },
    imgW: 73, // giảm còn ~60% (121 -> 73)
    tooltip: { title: "Phosphorus", desc: "Phối hợp với Calcium tái khoáng hóa men răng." },
    tipDir: "right" as const,
    parallaxFactor: 20,
  },
  {
    id: "fluorine",
    src: decor3,
    alt: "Fluoride",
    style: { top: "-4%", left: "60%" },
    imgW: 102, // giảm còn ~60% (170 -> 102)
    tooltip: { title: "Fluoride", desc: "Tăng cường men răng, ngăn ngừa sâu răng hiệu quả." },
    tipDir: "left" as const,
    parallaxFactor: 35,
  },
] as const;

// Vệ tinh icon — thêm icon liên quan răng, định vị rải đều xung quanh
const SATELLITE_BUBBLES = [
  {
    id: "tooth",
    icon: "ph-duotone ph-tooth",
    style: { top: "6%", right: "-2%" },
    bgColor: "rgba(2,132,199,0.12)",
    borderColor: "rgba(2,132,199,0.28)",
    iconColor: "var(--color-dental-500)",
    tooltip: { title: "Vệ sinh định kỳ", desc: "Lấy cao răng, đánh bóng răng chuyên nghiệp 6 tháng/lần." },
    tipDir: "left" as const,
    parallaxFactor: 42,
  },
  {
    id: "sparkle",
    icon: "ph-duotone ph-sparkle",
    style: { top: "28%", right: "-5%" },
    bgColor: "rgba(234,179,8,0.12)",
    borderColor: "rgba(234,179,8,0.28)",
    iconColor: "#ca8a04",
    tooltip: { title: "Tẩy trắng răng", desc: "Công nghệ Zoom Whitening, trắng sáng sau 1 buổi." },
    tipDir: "left" as const,
    parallaxFactor: 36,
  },
  {
    id: "heart",
    icon: "ph-duotone ph-heart",
    style: { bottom: "14%", right: "0%" },
    bgColor: "rgba(239,68,68,0.10)",
    borderColor: "rgba(239,68,68,0.24)",
    iconColor: "#ef4444",
    tooltip: { title: "Chăm sóc toàn diện", desc: "Theo dõi sức khỏe răng miệng lâu dài, không bỏ sót." },
    tipDir: "left" as const,
    parallaxFactor: 30,
  },
  {
    id: "shield",
    icon: "ph-duotone ph-shield-check",
    style: { bottom: "4%", left: "28%" },
    bgColor: "rgba(20,184,166,0.12)",
    borderColor: "rgba(20,184,166,0.28)",
    iconColor: "var(--color-teal-500)",
    tooltip: { title: "Cam kết an toàn", desc: "Thiết bị vô trùng chuẩn Châu Âu, bảo hành rõ ràng." },
    tipDir: "right" as const,
    parallaxFactor: 24,
  },
  {
    id: "syringe",
    icon: "ph-duotone ph-syringe",
    // Dời sang phải giữa, tránh đè lên calcium ở left: -8%
    style: { bottom: "26%", left: "52%" },
    bgColor: "rgba(168,85,247,0.10)",
    borderColor: "rgba(168,85,247,0.24)",
    iconColor: "#a855f7",
    tooltip: { title: "Gây tê không đau", desc: "Kỹ thuật tê vi tính STA, bệnh nhân không cảm thấy kim." },
    tipDir: "left" as const,
    parallaxFactor: 32,
  },
] as const;

// Danh sách icon tham gia lượt tự hiện tooltip (khoáng chất và vệ tinh)
const BUBBLE_IDS: readonly string[] = [...MINERAL_BUBBLES, ...SATELLITE_BUBBLES].map((b) => b.id);

// Phần điều khiển chung cho mỗi icon: hiện tooltip hay không, và các handler chuột, bàn phím, chạm
interface BubbleControl {
  active: boolean;
  onEnter: () => void;
  onLeave: () => void;
}

// Thuộc tính chung của nút icon: rê chuột, focus bằng bàn phím và chạm đều mở tooltip
function bubbleHandlers(ctrl: BubbleControl) {
  return {
    onMouseEnter: ctrl.onEnter,
    onMouseLeave: ctrl.onLeave,
    onFocus: ctrl.onEnter,
    onBlur: ctrl.onLeave,
    onClick: ctrl.onEnter,
    onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => {
      if (e.key === "Escape") e.currentTarget.blur();
    },
  };
}

// useDelayedHover — giải pháp dứt điểm chớp giật
// Khi chuột rời element, đợi 120ms trước khi ẩn tooltip
// Nếu chuột quay lại trong 120ms thì cancel timer, tooltip không ẩn
function useDelayedHover(delay = 120) {
  const [hovered, setHovered] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onEnter = () => {
    if (timer.current) clearTimeout(timer.current);
    setHovered(true);
  };

  const onLeave = () => {
    timer.current = setTimeout(() => setHovered(false), delay);
  };

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  return { hovered, onEnter, onLeave };
}

// TooltipCard — dùng chung, pointer-events none để không kích hoạt onLeave
// Dùng span (display block) vì tooltip nằm trong nút icon, mà trong button chỉ được chứa phần tử inline
function TooltipCard({
  show,
  title,
  desc,
  dir,
  id,
}: {
  show: boolean;
  title: string;
  desc: string;
  dir: "left" | "right" | "bottom" | "overlay";
  id?: string;
}) {
  // Người dùng bật giảm chuyển động: tooltip chỉ mờ dần, không trượt
  const reduce = useReducedMotion();
  const xInit = reduce ? 0 : dir === "right" ? -8 : dir === "left" ? 8 : 0;
  const yInit = reduce ? 0 : dir === "bottom" ? -6 : dir === "overlay" ? 6 : 0;

  return (
    <AnimatePresence>
      {show && (
        <motion.span
          id={id}
          initial={{ opacity: 0, x: xInit, y: yInit }}
          animate={{ opacity: 1, x: 0, y: 0 }}
          exit={{ opacity: 0, x: xInit, y: yInit }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          className="absolute z-50 block pointer-events-none text-left"
          style={
            dir === "right"
              ? { top: "50%", translateY: "-50%", left: "calc(100% + 14px)", width: 176 }
              : dir === "left"
              ? { top: "50%", translateY: "-50%", right: "calc(100% + 14px)", width: 176 }
              : dir === "overlay"
              // overlay: đè ngay trên nền ảnh (góc dưới, căn giữa theo chiều ngang),
              // không đẩy khối cha giãn thêm chỗ như kiểu bottom
              ? { bottom: 24, left: "50%", translateX: "-50%", width: 230 }
              : { top: "calc(100% + 10px)", left: "50%", translateX: "-50%", width: 210 }
          }
        >
          <span
            className="block rounded-2xl px-3.5 py-2.5"
            style={{
              background: "rgba(255,255,255,0.98)",
              backdropFilter: "blur(16px)",
              WebkitBackdropFilter: "blur(16px)",
              border: "1px solid rgba(2,132,199,0.13)",
              boxShadow: "0 8px 30px rgba(2,132,199,0.14)",
            }}
          >
            <span className="block text-sm font-semibold leading-none mb-1" style={{ color: "var(--color-dental-600)" }}>
              {title}
            </span>
            <span className="block text-xs leading-relaxed" style={{ color: "var(--color-neutral-600)" }}>
              {desc}
            </span>
          </span>
          {/* Mũi tên — chỉ render khi dir=bottom */}
          {dir === "bottom" && (
            <span className="flex justify-center" style={{ marginTop: -1 }}>
              <span style={{ width: 0, height: 0, borderLeft: "7px solid transparent", borderRight: "7px solid transparent", borderBottom: "7px solid rgba(255,255,255,0.98)" }} />
            </span>
          )}
        </motion.span>
      )}
    </AnimatePresence>
  );
}

// MineralBubble
function MineralBubble({
  bubble, rawX, rawY, ctrl,
}: {
  bubble: (typeof MINERAL_BUBBLES)[number];
  rawX: ReturnType<typeof useSpring>;
  rawY: ReturnType<typeof useSpring>;
  ctrl: BubbleControl;
}) {
  const tx = useTransform(rawX, (v) => v * bubble.parallaxFactor);
  const ty = useTransform(rawY, (v) => v * bubble.parallaxFactor);
  const hovered = ctrl.active;
  const tipId = `hero-tip-${bubble.id}`;

  return (
    <motion.button
      type="button"
      aria-label={bubble.tooltip.title}
      aria-describedby={hovered ? tipId : undefined}
      className="hero-bubble absolute z-20 block cursor-pointer rounded-full border-0 bg-transparent p-0"
      style={{ ...bubble.style, width: bubble.imgW, x: tx, y: ty }}
      {...bubbleHandlers(ctrl)}
    >
      <motion.img
        src={bubble.src}
        alt=""
        draggable={false}
        className="w-full h-auto select-none"
        animate={{
          scale: hovered ? 1.12 : 1,
          filter: hovered ? "drop-shadow(0 10px 24px rgba(2,132,199,0.4))" : "drop-shadow(0 4px 10px rgba(0,0,0,0.10))",
        }}
        transition={{ duration: 0.22, ease: "easeOut" }}
      />
      <TooltipCard show={hovered} title={bubble.tooltip.title} desc={bubble.tooltip.desc} dir={bubble.tipDir} id={tipId} />
    </motion.button>
  );
}

// SatelliteBubble
function SatelliteBubble({
  bubble, rawX, rawY, ctrl,
}: {
  bubble: (typeof SATELLITE_BUBBLES)[number];
  rawX: ReturnType<typeof useSpring>;
  rawY: ReturnType<typeof useSpring>;
  ctrl: BubbleControl;
}) {
  const tx = useTransform(rawX, (v) => v * bubble.parallaxFactor);
  const ty = useTransform(rawY, (v) => v * bubble.parallaxFactor);
  const hovered = ctrl.active;
  const tipId = `hero-tip-${bubble.id}`;

  return (
    <motion.button
      type="button"
      aria-label={bubble.tooltip.title}
      aria-describedby={hovered ? tipId : undefined}
      className="hero-bubble absolute z-20 block cursor-pointer rounded-full border-0 bg-transparent p-0"
      style={{ ...bubble.style, x: tx, y: ty }}
      {...bubbleHandlers(ctrl)}
    >
      <motion.span
        className="flex items-center justify-center rounded-full"
        style={{
          // 45px theo yêu cầu, giảm từ 87px vì vệ tinh bị to quá mức so với tổng thể
          width: 45, height: 45,
          background: bubble.bgColor,
          border: `1.5px solid ${bubble.borderColor}`,
          backdropFilter: "blur(10px)",
          WebkitBackdropFilter: "blur(10px)",
        }}
        animate={{
          scale: hovered ? 1.18 : 1,
          boxShadow: hovered ? `0 8px 24px ${bubble.borderColor}` : "0 2px 8px rgba(0,0,0,0.07)",
        }}
        transition={{ duration: 0.2, ease: "easeOut" }}
      >
        <i className={`${bubble.icon} text-lg`} style={{ color: bubble.iconColor }} aria-hidden="true" />
      </motion.span>
      <TooltipCard show={hovered} title={bubble.tooltip.title} desc={bubble.tooltip.desc} dir={bubble.tipDir} id={tipId} />
    </motion.button>
  );
}

export default function HeroSection({ slogan, sloganPhase, doctorCount, serviceCount }: HeroSectionProps) {
  const navigate = useNavigate();
  const sectionRef = useRef<HTMLElement>(null);
  // Parallax theo chuột chỉ bật trên màn rộng có chuột; tính lại khi đổi kích thước cửa sổ
  const isDesktop = useMediaQuery("(min-width: 1025px) and (hover: hover)");
  const reduceMotion = useReducedMotion();
  const parallaxOn = isDesktop && !reduceMotion;
  const { hovered: toothHovered, onEnter: toothEnter, onLeave: toothLeave } = useDelayedHover(100);
  // Tooltip các icon tự hiện lần lượt; rê chuột vào icon nào thì dừng và hiện icon đó
  const cycle = useBubbleAutoCycle(BUBBLE_IDS, sectionRef);
  const ctrlFor = (id: string): BubbleControl => ({
    active: cycle.activeId === id,
    onEnter: () => cycle.enter(id),
    onLeave: cycle.leave,
  });

  // Ba ô số liệu dưới nút: chỉ ghi điều hệ thống kiểm chứng được
  const trustStats = [
    { icon: "ph-duotone ph-stethoscope", value: doctorCount ?? "…", label: "Bác sĩ" },
    { icon: "ph-duotone ph-tooth", value: serviceCount ?? "…", label: "Dịch vụ" },
    { icon: "ph-duotone ph-calendar-check", value: "24/7", label: "Đặt lịch online" },
  ];

  const rawX = useSpring(0, { stiffness: 45, damping: 18 });
  const rawY = useSpring(0, { stiffness: 45, damping: 18 });
  const rotateX = useTransform(rawY, [-0.5, 0.5], [10, -10]);
  const rotateY = useTransform(rawX, [-0.5, 0.5], [-10, 10]);
  const toothX = useTransform(rawX, (v) => v * 12);
  const toothY = useTransform(rawY, (v) => v * 12);
  const textX = useTransform(rawX, (v) => v * -6);
  const textY = useTransform(rawY, (v) => v * -6);

  useEffect(() => {
    if (!parallaxOn) {
      rawX.set(0);
      rawY.set(0);
      return;
    }
    function onMouseMove(e: MouseEvent) {
      const el = sectionRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      rawX.set((e.clientX - r.left) / r.width - 0.5);
      rawY.set((e.clientY - r.top) / r.height - 0.5);
    }
    function onMouseLeave() { rawX.set(0); rawY.set(0); }
    const el = sectionRef.current;
    el?.addEventListener("mousemove", onMouseMove);
    el?.addEventListener("mouseleave", onMouseLeave);
    return () => { el?.removeEventListener("mousemove", onMouseMove); el?.removeEventListener("mouseleave", onMouseLeave); };
  }, [parallaxOn, rawX, rawY]);

  return (
    <section
      ref={sectionRef}
      aria-labelledby="hero-heading"
      className="relative h-[calc(80vh+90px)] flex items-center justify-center overflow-hidden pt-16"
      style={{ background: "var(--color-surface)" }}
    >
      <div className="absolute inset-0 pointer-events-none z-0" aria-hidden="true">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[700px] h-[500px] rounded-full"
          style={{ background: "radial-gradient(circle, rgba(2,132,199,0.09) 0%, transparent 68%)", filter: "blur(80px)" }} />
        <div className="absolute -bottom-20 right-10 w-[400px] h-[400px] rounded-full"
          style={{ background: "radial-gradient(circle, rgba(20,184,166,0.06) 0%, transparent 68%)", filter: "blur(70px)" }} />
      </div>

      <div className="max-w-[1600px] w-full h-full mx-auto px-6 lg:px-12 grid lg:grid-cols-12 gap-8 items-center relative z-10">

        {/* CỘT TRÁI */}
        <motion.div className="lg:col-span-5 flex flex-col justify-center"
          style={parallaxOn ? { x: textX, y: textY } : {}}>
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border w-fit mb-5"
            style={{ background: "rgba(240,247,255,0.85)", borderColor: "var(--color-dental-200)", backdropFilter: "blur(8px)" }}>
            <span className="w-2 h-2 rounded-full" style={{ background: "var(--color-dental-500)", animation: "btnPulseIdle 2.4s ease-out infinite" }} />
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--color-dental-700)" }}>
              Phòng khám nha khoa uy tín
            </span>
          </div>

          {/* Chiều cao tối thiểu giữ chỗ cho slogan dài nhất để chữ chạy không đẩy nội dung bên dưới;
              trên điện thoại cỡ 32px đủ cho mỗi dòng nằm gọn một hàng nên giữ chỗ thấp hơn, không để khoảng trống */}
          <h1 id="hero-heading" className="tracking-tight min-h-[5.5rem] sm:min-h-[6rem] lg:min-h-[8.5rem]">
            <span className="block text-[32px] sm:text-4xl lg:text-5xl font-semibold leading-tight"
              style={{ color: "var(--color-neutral-800)", animation: sloganPhase === "in" ? "heroSlideIn 0.55s cubic-bezier(0.22,1,0.36,1) forwards" : "heroSlideOut 0.4s ease-in forwards" }}>
              {slogan.line1}
            </span>
            <span className="block text-[32px] sm:text-4xl lg:text-5xl font-semibold mt-1 leading-tight"
              style={{ color: "var(--color-dental-600)", opacity: 0, animation: sloganPhase === "in" ? "heroSlideIn 0.55s cubic-bezier(0.22,1,0.36,1) 0.1s forwards" : "heroSlideOut 0.4s ease-in forwards" }}>
              {slogan.line2}
            </span>
          </h1>

          <p className="mt-5 text-base leading-relaxed" style={{ color: "var(--color-neutral-500)" }}>
            Từ lần đặt lịch đầu tiên đến khi hoàn tất điều trị,{" "}
            <strong style={{ color: "var(--color-neutral-700)", fontWeight: 600 }}>AndySmile</strong>{" "}
            luôn đồng hành cùng bạn trong toàn bộ hành trình chăm sóc nụ cười.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3.5">
            <button onClick={() => navigate("/booking")}
              className="btn btn-primary btn-pulse-glow hero-cta-primary h-12 px-6 text-[15px] flex items-center gap-2">
              <i className="ph-bold ph-calendar-plus text-base" aria-hidden="true" />
              Đặt lịch khám ngay
            </button>
            <a href="#dich-vu" className="btn btn-draw h-12 px-6 text-[15px]">
              Xem các dịch vụ<span className="draw-sides" aria-hidden="true" />
            </a>
          </div>

          <div className="mt-10">
            <div className="grid grid-cols-3 divide-x rounded-2xl overflow-hidden"
              style={{ background: "rgba(255,255,255,0.75)", backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)", border: "1px solid rgba(2,132,199,0.15)", boxShadow: "0 2px 20px rgba(2,132,199,0.08), inset 0 1px 0 rgba(255,255,255,0.9)" }}>
              {trustStats.map((stat) => (
                <div key={stat.label} className="flex flex-col items-center gap-1 py-3 px-2">
                  <i className={`${stat.icon} text-lg`} style={{ color: "var(--color-dental-400)" }} aria-hidden="true" />
                  <p className="text-base font-semibold leading-none tracking-tight" style={{ color: "var(--color-dental-800)" }}>{stat.value}</p>
                  <p className="text-xs leading-none text-center" style={{ color: "var(--color-neutral-500)" }}>{stat.label}</p>
                </div>
              ))}
            </div>
          </div>
        </motion.div>

        {/* CỘT PHẢI */}
        <div className="lg:col-span-7 relative flex items-center justify-center h-full">
          {/* overflow: visible để bubble absolute không bị clip ra ngoài */}
          <motion.div
            className="relative w-full h-full"
            style={{
              // Hiệu ứng: hình răng chính cần phủ gần khín cột phải (col-span-7)
              // nên bỏ trần cứng 660px, dùng w-full để khung cha co giãn theo đúng
              // độ rộng thực tế của cột (khoảng 537px ở lg, ~687px từ xl trở lên).
              overflow: "visible",
              ...(parallaxOn ? { rotateX, rotateY, transformStyle: "preserve-3d" } : {}),
            }}
          >
            {/* Hình răng chính — giữ nguyên tỷ lệ gốc của ảnh (object-contain), không
            crop/zoom. Khối cha không ép max-h để tránh bị khoảng trắng trên/dưới
            ép nhỏ nội dung, chiều cao tự nhiên theo đúng tỷ lệ ảnh thật */}
            <motion.div
              className="relative z-10 cursor-default w-full h-full flex items-center justify-center"
              style={{
                ...(parallaxOn ? { x: toothX, y: toothY } : {}),
                // isolation: isolate ép mix-blend-mode chỉ trộn với backgroundColor
                // ngay bên dưới, không bị dính màu 2 khối gradient decor phía sau
                // section (nguyên nhân khiến nền ảnh loang màu lệch tông trang)
                isolation: "isolate",
                backgroundColor: "var(--color-surface)",
              }}
              onMouseEnter={toothEnter}
              onMouseLeave={toothLeave}
            >
              <img
                src={toothImg}
                alt="Mô hình răng 3D AndySmile Dental"
                draggable={false}
                fetchPriority="high"
                className="h-full w-auto max-w-full object-contain select-none block"
                // mix-blend-mode: multiply xóa nền trắng của PNG không có alpha
                // Nền trắng * màu surface = màu surface, trông như transparent
                style={{ mixBlendMode: "multiply" }}
              />

              {/* Tooltip hình răng — đè trực tiếp lên nền ảnh, không đẩy khối cha giãn thêm chỗ bên dưới */}
              <TooltipCard
                show={toothHovered}
                title="AndySmile Dental"
                desc="Công nghệ hiện đại, đội ngũ chuyên nghiệp, cam kết nụ cười đẹp bền lâu."
                dir="overlay"
              />
            </motion.div>

            {/* Bubble khoáng chất */}
            {MINERAL_BUBBLES.map((bubble) => (
              <MineralBubble key={bubble.id} bubble={bubble} rawX={rawX} rawY={rawY} ctrl={ctrlFor(bubble.id)} />
            ))}

            {/* Vệ tinh icon */}
            {SATELLITE_BUBBLES.map((bubble) => (
              <SatelliteBubble key={bubble.id} bubble={bubble} rawX={rawX} rawY={rawY} ctrl={ctrlFor(bubble.id)} />
            ))}
          </motion.div>
        </div>

      </div>

      {/* Scroll indicator */}
      <div className="hidden lg:flex absolute bottom-8 left-0 right-0 flex-col items-center gap-1 z-20" aria-hidden="true">
        <span className="text-xs uppercase tracking-[0.2em] font-medium" style={{ color: "var(--color-neutral-400)" }}>Khám phá</span>
        <div className="flex flex-col items-center gap-0.5">
          <i className="hero-scroll-arrow ph-bold ph-caret-down text-sm" style={{ color: "var(--color-neutral-400)" }} />
          <i className="hero-scroll-arrow ph-bold ph-caret-down text-sm" style={{ color: "var(--color-neutral-400)" }} />
          <i className="hero-scroll-arrow ph-bold ph-caret-down text-sm" style={{ color: "var(--color-neutral-400)" }} />
        </div>
      </div>
    </section>
  );
}
