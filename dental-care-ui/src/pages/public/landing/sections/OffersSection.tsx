// ── OffersSection — Dynamic 3D Glass Cards (Gemini v2) ──
// Landing page section — không áp dụng design token nội bộ, dùng màu riêng cho landing.
// Kỹ thuật: 3D Tilt + Mouse Spotlight, Counter animation, Float icon, CTA ẩn/hiện hover.

import { useRef, useEffect, useState } from "react";
import { motion, useInView, useMotionValue, useTransform, animate, useSpring } from "framer-motion";

interface OffersSectionProps {
  activeOffer: number;
}

const POSTER_OFFERS = [
  {
    id: "offer-1",
    heroText: "MIỄN PHÍ",
    heroSub: "Tư vấn & Chụp phim 3D",
    accentColor: "#0284c7",
    glowColor: "rgba(2, 132, 199, 0.25)",
    icon: "ph-gift",
    tag: "QUÀ TẶNG LẦN ĐẦU",
    desc: "Áp dụng cho khách hàng đặt lịch khám tổng quát & chụp phim Panorama lần đầu tiên.",
    isCounter: false,
    counterTarget: null,
    counterSuffix: "",
  },
  {
    id: "offer-2",
    heroText: "0%",
    heroSub: "Lãi suất trả góp",
    accentColor: "#d97706",
    glowColor: "rgba(217, 119, 6, 0.25)",
    icon: "ph-percent",
    tag: "TRẢ GÓP LIÊN KẾT",
    desc: "Chia nhỏ chi phí theo từng giai đoạn điều trị Niềng răng, Implant không lo tài chính.",
    isCounter: true,
    counterTarget: 0,
    counterSuffix: "%",
  },
  {
    id: "offer-3",
    heroText: "0đ",
    heroSub: "Phí tái khám định kỳ",
    accentColor: "#0d9488",
    glowColor: "rgba(13, 148, 136, 0.25)",
    icon: "ph-calendar-check",
    tag: "CAM KẾT TRỌN ĐỜI",
    desc: "Miễn phí toàn bộ chi phí khám & theo dõi định kỳ sau điều trị theo phác đồ bác sĩ.",
    isCounter: true,
    counterTarget: 0,
    counterSuffix: "đ",
  },
];

// Component đếm số — đếm từ 100 xuống target trong 1.4s
function CounterHero({
  target,
  suffix,
  accentColor,
  inView,
}: {
  target: number;
  suffix: string;
  accentColor: string;
  inView: boolean;
}) {
  const count = useMotionValue(100);
  const rounded = useTransform(count, (v) => `${Math.round(v)}${suffix}`);

  useEffect(() => {
    if (!inView) return;
    const controls = animate(count, target, {
      duration: 1.4,
      ease: [0.16, 1, 0.3, 1],
    });
    return () => controls.stop();
  }, [inView, target, count]);

  return (
    <motion.span
      className="block leading-none select-none tracking-tight"
      style={{
        fontSize: "clamp(3.5rem, 6vw, 5rem)",
        fontWeight: 800,
        color: accentColor,
        fontVariantNumeric: "tabular-nums",
      }}
    >
      {rounded}
    </motion.span>
  );
}

// Card 3D Tilt + Mouse Spotlight
function OfferCard({
  offer,
  index,
  inView,
  isActiveDefault,
}: {
  offer: (typeof POSTER_OFFERS)[number];
  index: number;
  inView: boolean;
  isActiveDefault: boolean;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [spotX, setSpotX] = useState(50);
  const [spotY, setSpotY] = useState(50);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const rotateX = useSpring(useTransform(mouseY, [-0.5, 0.5], [12, -12]), {
    stiffness: 200,
    damping: 20,
  });
  const rotateY = useSpring(useTransform(mouseX, [-0.5, 0.5], [-12, 12]), {
    stiffness: 200,
    damping: 20,
  });

  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    mouseX.set(x);
    mouseY.set(y);
    // Lưu vị trí spotlight dạng % để dùng trong CSS gradient
    setSpotX(((x + 0.5) * 100));
    setSpotY(((y + 0.5) * 100));
  }

  function handleMouseLeave() {
    setIsHovered(false);
    mouseX.set(0);
    mouseY.set(0);
  }

  return (
    <motion.div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={handleMouseLeave}
      initial={{ opacity: 0, y: 30 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.6, ease: "easeOut", delay: index * 0.15 }}
      style={{ perspective: 1000 }}
      className="relative group"
    >
      <motion.div
        style={{
          rotateX: isHovered ? rotateX : 0,
          rotateY: isHovered ? rotateY : 0,
          transformStyle: "preserve-3d",
          borderColor: isHovered ? offer.accentColor : "rgba(226, 232, 240, 0.8)",
          boxShadow: isHovered
            ? `0 20px 40px ${offer.glowColor}`
            : "0 4px 16px rgba(0,0,0,0.06)",
        }}
        className={`relative h-full flex flex-col justify-between p-8 rounded-3xl border transition-colors duration-300 ${
          isHovered || isActiveDefault
            ? "bg-white/80 backdrop-blur-xl"
            : "bg-white/40 backdrop-blur-md"
        }`}
      >
        {/* Spotlight bám theo chuột */}
        {isHovered && (
          <div
            className="pointer-events-none absolute inset-0 rounded-3xl transition-opacity duration-300"
            style={{
              background: `radial-gradient(600px circle at ${spotX}% ${spotY}%, ${offer.glowColor}, transparent 40%)`,
            }}
          />
        )}

        {/* Badge tag + Icon float */}
        <div>
          <div className="flex items-center justify-between mb-6">
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold tracking-wider uppercase"
              style={{
                backgroundColor: `${offer.accentColor}18`,
                color: offer.accentColor,
                border: `1px solid ${offer.accentColor}35`,
              }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full animate-ping"
                style={{ backgroundColor: offer.accentColor }}
              />
              {offer.tag}
            </span>

            <motion.div
              animate={{ y: isHovered ? [0, -6, 0] : 0 }}
              transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
              className="w-12 h-12 rounded-2xl flex items-center justify-center text-xl"
              style={{
                background: `${offer.accentColor}15`,
                color: offer.accentColor,
                border: `1px solid ${offer.accentColor}25`,
              }}
            >
              <i className={`ph-duotone ${offer.icon}`} />
            </motion.div>
          </div>

          {/* Hero text / counter */}
          <div className="my-2">
            {offer.isCounter && offer.counterTarget !== null ? (
              <CounterHero
                target={offer.counterTarget}
                suffix={offer.counterSuffix}
                accentColor={offer.accentColor}
                inView={inView}
              />
            ) : (
              <motion.span
                animate={{ scale: isHovered ? 1.05 : 1 }}
                transition={{ duration: 0.2 }}
                className="block leading-none select-none tracking-tight"
                style={{
                  fontSize: "clamp(3rem, 5vw, 4.2rem)",
                  fontWeight: 800,
                  background: `linear-gradient(135deg, ${offer.accentColor}, #0f172a)`,
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  backgroundClip: "text",
                }}
              >
                {offer.heroText}
              </motion.span>
            )}

            <p
              className="mt-2 text-base font-semibold"
              style={{ color: "#1e293b" }}
            >
              {offer.heroSub}
            </p>
          </div>

          <p className="mt-4 text-sm leading-relaxed" style={{ color: "#64748b" }}>
            {offer.desc}
          </p>
        </div>

        {/* CTA footer ẩn/hiện khi hover */}
        <div
          className="mt-8 pt-4 flex items-center justify-between"
          style={{ borderTop: "1px solid rgba(226,232,240,0.8)" }}
        >
          <span
            className="text-xs font-semibold transition-colors duration-200"
            style={{ color: isHovered ? "#334155" : "#94a3b8" }}
          >
            Nhận ưu đãi ngay
          </span>
          <motion.div
            animate={{ x: isHovered ? 4 : 0 }}
            transition={{ duration: 0.2 }}
            className="w-8 h-8 rounded-full flex items-center justify-center text-white"
            style={{ backgroundColor: offer.accentColor }}
          >
            <i className="ph-bold ph-arrow-right text-xs" />
          </motion.div>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function OffersSection({ activeOffer }: OffersSectionProps) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const inView = useInView(sectionRef, { once: true, amount: 0.2 });

  return (
    <section
      id="uu-dai"
      ref={sectionRef}
      className="py-20 md:py-28 relative overflow-hidden"
    >
      {/* Ambient glow orb phía sau */}
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[400px] pointer-events-none -z-10 rounded-full"
        style={{
          background:
            "radial-gradient(ellipse, rgba(2,132,199,0.12) 0%, rgba(13,148,136,0.08) 50%, transparent 70%)",
          filter: "blur(80px)",
        }}
      />

      <div className="max-w-6xl mx-auto px-6">
        {/* Heading — Punchy editorial style, bỏ lối viết PowerPoint */}
        <div className="relative text-center max-w-4xl mx-auto px-4 py-6 overflow-hidden select-none">

          {/* Watermark chữ khổng lồ chìm phía sau tạo chiều sâu */}
          <span
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 uppercase whitespace-nowrap pointer-events-none -z-10 tracking-tighter"
            style={{
              fontSize: "clamp(4rem, 12vw, 140px)",
              fontWeight: 900,
              color: "rgba(226,232,240,0.55)",
            }}
          >
            KHÔNG PHÍ ẨN
          </span>

          {/* Badge dark pill — contrast mạnh, khác hẳn badge pastel thông thường */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={inView ? { opacity: 1, scale: 1 } : {}}
            transition={{ duration: 0.4 }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold tracking-wider uppercase shadow-xl mb-6"
            style={{ background: "#0f172a", color: "#fff" }}
          >
            <span
              className="w-2 h-2 rounded-full animate-ping"
              style={{ backgroundColor: "#34d399" }}
            />
            Cam kết AndySmile
          </motion.div>

          {/* Tiêu đề chính — tuyên ngôn thẳng thắn */}
          <motion.h2
            initial={{ opacity: 0, y: 15 }}
            animate={inView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="tracking-tight leading-[1.1]"
            style={{
              fontSize: "clamp(2rem, 5vw, 3.5rem)",
              fontWeight: 800,
              color: "#0f172a",
            }}
          >
            Khoản chi rõ ràng.{" "}
            <br className="hidden sm:block" />
            <span
              style={{
                background: "linear-gradient(90deg, #0284c7, #0d9488)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text",
              }}
            >
              Không "bẫy" chi phí.
            </span>
          </motion.h2>

          {/* Subtitle có trọng lượng */}
          <motion.p
            initial={{ opacity: 0, y: 15 }}
            animate={inView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="mt-5 text-base sm:text-lg max-w-2xl mx-auto leading-relaxed"
            style={{ color: "#64748b", fontWeight: 500 }}
          >
            Báo giá trọn gói 100% trước khi điều trị. Bạn chỉ trả{" "}
            <span
              style={{
                color: "#0f172a",
                fontWeight: 700,
                textDecoration: "underline",
                textDecorationColor: "#0284c7",
                textDecorationThickness: "2px",
                textUnderlineOffset: "4px",
              }}
            >
              đúng số tiền trên phác đồ
            </span>
            . Không hơn một đồng.
          </motion.p>
        </div>

        {/* 3 Card */}
        <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-8">
          {POSTER_OFFERS.map((offer, index) => (
            <OfferCard
              key={offer.id}
              offer={offer}
              index={index}
              inView={inView}
              isActiveDefault={index === activeOffer}
            />
          ))}
        </div>

        {/* Footer note */}
        <motion.p
          className="mt-12 text-center text-xs"
          style={{ color: "#94a3b8" }}
          initial={{ opacity: 0 }}
          animate={inView ? { opacity: 1 } : {}}
          transition={{ duration: 0.5, delay: 0.6 }}
        >
          * Các ưu đãi được áp dụng trực tiếp khi đăng ký tư vấn qua Website AndySmile Dental.
        </motion.p>
      </div>
    </section>
  );
}
