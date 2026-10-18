// ServicesSection.tsx — carousel logic + layout
// Card UI và hiệu ứng nút tách sang ServicesCarouselCard.tsx
//
// Fix cursor:
//   - Không set cursor: grab trên container, chuột mặc định là mũi tên
//   - Không dùng setPointerCapture (gây mất hover/click con), thay bằng window listener
//   - Dùng state isDraggingState để re-render đúng, tránh nút bị kẹt pointerEvents:none

import { useState, useRef, useCallback, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import Reveal from "../components/Reveal";
import type { ServiceGroup } from "../useLandingData";
import type { DentalServiceItem } from "../../../../api/bookingPublicApi";
import ServicesCarouselCard from "./ServicesCarouselCard";

const IMG_1 = "https://uploads-ssl.webflow.com/63f5c4b5515277076bce21b5/6405a8aa9b368461713407fb_services-img-01.jpg";
const IMG_2 = "https://uploads-ssl.webflow.com/63f5c4b5515277076bce21b5/6405a8a92a4d34434c4a6eff_services-img-03.jpg";
const IMG_3 = "https://uploads-ssl.webflow.com/63f5c4b5515277076bce21b5/6405a8a9257c74a5ed1d473c_services-img-02.jpg";

// Gradient 50/50 — opacity thấp để ảnh nền nổi bật, màu chỉ tạo tint nhận diện nhẹ
const BASE_SERVICES = [
  { id: "braces",    num: "01", title: "Niềng Răng Thẩm Mỹ",  desc: "Khắc phục triệt để răng hô, móm, lệch lạc. Lập phác đồ điều trị 3D chuẩn xác, bảo tồn tối đa răng thật.", image: IMG_1, overlay: "linear-gradient(to bottom, rgba(30,58,138,0.32) 0%, rgba(37,99,235,0.22) 50%, rgba(0,0,0,0.04) 100%)" },
  { id: "implant",   num: "02", title: "Cấy Ghép Implant",     desc: "Trồng răng không đau với công nghệ định vị 3D. Khôi phục 99% khả năng ăn nhai và thẩm mỹ như răng thật.", image: IMG_2, overlay: "linear-gradient(to bottom, rgba(6,78,59,0.32) 0%, rgba(5,150,105,0.22) 50%, rgba(0,0,0,0.04) 100%)" },
  { id: "veneer",    num: "03", title: "Răng Sứ Thẩm Mỹ",     desc: "Thiết kế dáng răng chuẩn tỉ lệ vàng khuôn mặt. Mỏng nhẹ, không mài nhỏ răng, không gây viêm lợi.", image: IMG_3, overlay: "linear-gradient(to bottom, rgba(76,29,149,0.32) 0%, rgba(124,58,237,0.22) 50%, rgba(0,0,0,0.04) 100%)" },
  { id: "whitening", num: "04", title: "Tẩy Trắng Răng",       desc: "Trắng sáng lên 8-10 tone chỉ sau 1 buổi. An toàn cho men răng, không gây ê buốt kéo dài.", image: IMG_1, overlay: "linear-gradient(to bottom, rgba(146,64,14,0.32) 0%, rgba(217,119,6,0.22) 50%, rgba(0,0,0,0.04) 100%)" },
  { id: "pediatric", num: "05", title: "Nha Khoa Trẻ Em",      desc: "Không gian thân thiện, bác sĩ chuyên biệt. Xây dựng thói quen vệ sinh răng miệng đúng cách từ sớm.", image: IMG_2, overlay: "linear-gradient(to bottom, rgba(131,24,67,0.32) 0%, rgba(219,39,119,0.22) 50%, rgba(0,0,0,0.04) 100%)" },
  { id: "general",   num: "06", title: "Nha Khoa Tổng Quát",   desc: "Chăm sóc sức khỏe răng miệng toàn diện cho cả gia đình. Vô trùng tuyệt đối, quy trình nhẹ nhàng.", image: IMG_3, overlay: "linear-gradient(to bottom, rgba(7,89,133,0.32) 0%, rgba(2,132,199,0.22) 50%, rgba(0,0,0,0.04) 100%)" },
];

const N = BASE_SERVICES.length;
const ITEMS = [...BASE_SERVICES, ...BASE_SERVICES, ...BASE_SERVICES];

const CARD_W = 340;
const GAP = 20;
const CARD_STEP = CARD_W + GAP;

interface ServicesSectionProps {
  services: DentalServiceItem[];
  loadingServices: boolean;
  serviceGroups: ServiceGroup[];
}

export default function ServicesSection({
  services: _s,
  loadingServices: _l,
  serviceGroups: _g,
}: ServicesSectionProps) {
  const navigate = useNavigate();

  const [activeIndex, setActiveIndex] = useState(0);
  const [offsetX, setOffsetX] = useState(-(N * CARD_STEP));
  const [animate, setAnimate] = useState(false);

  // isDraggingState dùng để re-render container (đổi cursor khi đang kéo)
  const [isDraggingState, setIsDraggingState] = useState(false);

  // Refs cho drag — không gây re-render khi cập nhật giữa chừng
  const isDragging = useRef(false);
  const hasMoved = useRef(false);
  const startMouseX = useRef(0);
  const startOffsetX = useRef(0);
  const currentOffsetX = useRef(-(N * CARD_STEP));

  // Sync ref với state để snapAndLoop đọc được giá trị mới nhất
  useEffect(() => {
    currentOffsetX.current = offsetX;
  }, [offsetX]);

  function offsetForVirtual(vIdx: number) {
    return -(vIdx * CARD_STEP);
  }

  // Snap về card gần nhất, teleport về vùng giữa nếu cần
  const snapAndLoop = useCallback((rawOffset: number) => {
    const rawIdx = Math.round(-rawOffset / CARD_STEP);
    const clampedVIdx = Math.max(0, Math.min(ITEMS.length - 1, rawIdx));
    const realIdx = ((clampedVIdx % N) + N) % N;
    const middleVIdx = N + realIdx;

    setAnimate(true);
    setOffsetX(offsetForVirtual(clampedVIdx));
    setActiveIndex(realIdx);

    if (middleVIdx !== clampedVIdx) {
      setTimeout(() => {
        setAnimate(false);
        setOffsetX(offsetForVirtual(middleVIdx));
        currentOffsetX.current = offsetForVirtual(middleVIdx);
      }, 360);
    }
  }, []);

  function move(dir: 1 | -1) {
    const rawIdx = Math.round(-currentOffsetX.current / CARD_STEP);
    const nextVIdx = Math.max(0, Math.min(ITEMS.length - 1, rawIdx + dir));
    const realIdx = ((nextVIdx % N) + N) % N;
    const middleVIdx = N + realIdx;

    setAnimate(true);
    setOffsetX(offsetForVirtual(nextVIdx));
    setActiveIndex(realIdx);

    if (middleVIdx !== nextVIdx) {
      setTimeout(() => {
        setAnimate(false);
        setOffsetX(offsetForVirtual(middleVIdx));
        currentOffsetX.current = offsetForVirtual(middleVIdx);
      }, 360);
    }
  }

  function jumpTo(realIdx: number) {
    const middleVIdx = N + realIdx;
    setAnimate(true);
    setOffsetX(offsetForVirtual(middleVIdx));
    currentOffsetX.current = offsetForVirtual(middleVIdx);
    setActiveIndex(realIdx);
  }

  // Mouse down trên track — bắt đầu drag
  const onMouseDown = useCallback((e: React.MouseEvent) => {
    // Chỉ kéo bằng chuột trái
    if (e.button !== 0) return;
    isDragging.current = true;
    hasMoved.current = false;
    startMouseX.current = e.clientX;
    startOffsetX.current = currentOffsetX.current;
    setIsDraggingState(true);

    // Gắn listener lên window để bắt move/up kể cả khi chuột ra ngoài container
    // Không dùng setPointerCapture vì nó chiếm pointer khỏi các element con
    const onMove = (ev: MouseEvent) => {
      if (!isDragging.current) return;
      const delta = ev.clientX - startMouseX.current;
      if (Math.abs(delta) > 4) {
        hasMoved.current = true;
        const newOffset = startOffsetX.current + delta;
        currentOffsetX.current = newOffset;
        setAnimate(false);
        setOffsetX(newOffset);
      }
    };

    const onUp = () => {
      if (!isDragging.current) return;
      isDragging.current = false;
      setIsDraggingState(false);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);

      if (hasMoved.current) {
        snapAndLoop(currentOffsetX.current);
      }
      // Reset hasMoved sau một tick để onClick trên nút không bị chặn
      setTimeout(() => { hasMoved.current = false; }, 0);
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }, [snapAndLoop]);

  return (
    <section
      id="dich-vu"
      style={{
        backgroundColor: "#fafbfd",
        paddingTop: "32px",
        paddingBottom: "70px",
        position: "relative",
        zIndex: 2,
        overflow: "hidden",
      }}
    >
      <div className="max-w-7xl mx-auto px-5 lg:px-10">

        {/* Heading */}
        <Reveal style={{ marginBottom: "65px", overflow: "hidden" }}>
          <div>
            <p style={{ color: "#407af5", fontSize: "12px", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: "8px", lineHeight: "160%" }}>
              Dịch vụ
            </p>
            <h2 style={{ color: "#33353c", fontSize: "clamp(32px, 4vw, 48px)", fontWeight: 400, lineHeight: "120%", margin: 0 }}>
              Dịch Vụ Của Chúng Tôi
            </h2>
          </div>
        </Reveal>

        {/* Nav số + Arrow */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "24px" }}>
          <div style={{ display: "flex", alignItems: "center", fontSize: "14px" }}>
            {BASE_SERVICES.map((item, idx) => {
              const isActive = activeIndex === idx;
              return (
                <button
                  key={item.id}
                  onClick={() => jumpTo(idx)}
                  style={{
                    position: "relative",
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                    color: isActive ? "#407af5" : "#838BA7",
                    fontSize: "14px",
                    lineHeight: 1,
                    padding: isActive ? "0 55px 0 9px" : "0 9px",
                    transition: "padding 0.3s ease-in-out, color 0.3s",
                    height: "40px",
                    display: "flex",
                    alignItems: "center",
                  }}
                >
                  {item.num}
                  <AnimatePresence>
                    {isActive && (
                      <motion.span
                        layoutId="navLine"
                        initial={{ width: 0, opacity: 0 }}
                        animate={{ width: 44, opacity: 1 }}
                        exit={{ width: 0, opacity: 0 }}
                        transition={{ type: "spring", stiffness: 320, damping: 30 }}
                        style={{
                          position: "absolute",
                          right: "9px",
                          top: "50%",
                          transform: "translateY(-50%)",
                          height: "1px",
                          backgroundColor: "#407af5",
                          display: "block",
                        }}
                      />
                    )}
                  </AnimatePresence>
                </button>
              );
            })}
          </div>

          <div style={{ display: "flex", gap: "20px", flexShrink: 0 }}>
            {([-1, 1] as const).map((dir) => (
              <button
                key={dir}
                onClick={() => move(dir)}
                aria-label={dir === -1 ? "Dịch vụ trước" : "Dịch vụ tiếp theo"}
                style={{
                  width: "72px", height: "72px", borderRadius: "50%",
                  border: "1px solid rgba(131,139,167,0.4)", background: "transparent",
                  color: "#407af5", cursor: "pointer",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: "18px", transition: "border-color 0.3s ease-out, background-color 0.3s ease-out, color 0.3s ease-out", flexShrink: 0,
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = "#407af5";
                  e.currentTarget.style.borderColor = "#407af5";
                  e.currentTarget.style.color = "#fff";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = "transparent";
                  e.currentTarget.style.borderColor = "rgba(131,139,167,0.4)";
                  e.currentTarget.style.color = "#407af5";
                }}
              >
                <i className={`ph-bold ${dir === -1 ? "ph-caret-left" : "ph-caret-right"}`} />
              </button>
            ))}
          </div>
        </div>

        {/* Track container */}
        <div
          style={{
            overflow: "hidden",
            cursor: isDraggingState ? "grabbing" : "default",
            userSelect: "none",
          }}
        >
          <div
            onMouseDown={onMouseDown}
            style={{
              display: "flex",
              gap: `${GAP}px`,
              transform: `translateX(${offsetX}px)`,
              transition: animate ? "transform 0.35s cubic-bezier(0.25, 1, 0.5, 1)" : "none",
              willChange: "transform",
            }}
          >
            {ITEMS.map((item, vIdx) => {
              const realIdx = vIdx % N;
              const isActive = realIdx === activeIndex;

              return (
                <ServicesCarouselCard
                  key={`${item.id}-${vIdx}`}
                  item={item}
                  isActive={isActive}
                  cardWidth={CARD_W}
                  hasMoved={hasMoved}
                />
              );
            })}
          </div>
        </div>

        {/* Bottom CTA bar */}
        <Reveal
          className="mt-12 p-6 md:p-8 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-6 border"
          style={{
            background: "rgba(255,255,255,0.80)",
            backdropFilter: "blur(12px)",
            WebkitBackdropFilter: "blur(12px)",
            borderColor: "rgba(2,132,199,0.15)",
            boxShadow: "0 2px 20px rgba(2,132,199,0.07)",
          }}
        >
          <div className="flex items-center gap-4 text-center md:text-left">
            <div
              className="w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 mx-auto md:mx-0"
              style={{ background: "rgba(2,132,199,0.10)", color: "var(--color-dental-500)" }}
            >
              <i className="ph-duotone ph-receipt text-2xl" />
            </div>
            <div>
              <h4 className="font-bold text-lg" style={{ color: "var(--color-neutral-900)" }}>
                Bạn cần tham khảo chi tiết toàn bộ bảng giá?
              </h4>
              <p className="text-sm mt-0.5" style={{ color: "var(--color-neutral-500)" }}>
                Minh bạch 100% chi phí điều trị, không phát sinh chi phí ẩn.
              </p>
            </div>
          </div>
          <button
            onClick={() => navigate("/booking")}
            className="btn btn-primary whitespace-nowrap flex items-center gap-2 px-6 py-3 text-sm"
          >
            <i className="ph-bold ph-calendar-check text-base" />
            Xem Bảng Giá & Đặt Lịch Khám
          </button>
        </Reveal>

      </div>
    </section>
  );
}
