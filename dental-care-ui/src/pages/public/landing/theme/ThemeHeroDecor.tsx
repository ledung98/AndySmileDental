// Trang trí đặt trong hero: hộp quà, người tuyết, ông già Noel (Giáng sinh); cành mai, cành đào, đèn lồng, lì xì (Tết).
// Hộp quà và lì xì tự hé nắp định kỳ, rê chuột hoặc nhấn để mở và xem ưu đãi thật của phòng khám (cùng nội dung mục "Ba tấm vé").
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { LandingThemeName } from "../../../../types/landingTheme";
import { OFFERS, OFFER_STUBS } from "../constants";
import { useReducedMotion } from "../useMedia";
import { DAO_POINTS, FLOWER_DEFS, MAI_POINTS, branchSvg, envelopeSvg, giftSvg, lanternSvg } from "./themeSvg";

interface Props {
  theme: LandingThemeName;
}

// Đốm sáng lấp lánh rải ngẫu nhiên; tạo một lần cho mỗi lần hiện để không nhảy vị trí khi render lại
function useSparkles(n: number) {
  const [list] = useState(() =>
    Array.from({ length: n }, () => ({
      left: Math.random() * 96,
      top: 6 + Math.random() * 80,
      size: 8 + Math.random() * 12,
      delay: -Math.random() * 3,
      dur: 2 + Math.random() * 2,
    })),
  );
  return list;
}

function Sparkles({ n }: { n: number }) {
  const list = useSparkles(n);
  return (
    <>
      {list.map((s, i) => (
        <span
          key={i}
          className="fx-spk"
          style={{ left: `${s.left}%`, top: `${s.top}%`, width: s.size, height: s.size, animationDelay: `${s.delay}s`, animationDuration: `${s.dur}s` }}
        />
      ))}
    </>
  );
}

// Quản lý nhóm hộp ưu đãi: hộp nào đang mở, hộp nào đang tự hé nắp; nhấn ra ngoài hoặc bấm Esc thì đóng
function useOfferBoxes(count: number) {
  const reduced = useReducedMotion();
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  const [peekIdx, setPeekIdx] = useState<number | null>(null);

  const onOpen = useCallback((index: number, open: boolean) => {
    setOpenIdx((cur) => (open ? index : cur === index ? null : cur));
  }, []);

  useEffect(() => {
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== "Escape") return;
      if (e instanceof MouseEvent && (e.target as HTMLElement).closest(".fx-box-wrap")) return;
      setOpenIdx(null);
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("click", close); document.removeEventListener("keydown", close); };
  }, []);

  // Cứ 6 giây một hộp tự hé nắp trong 2,6 giây, lần lượt từng hộp
  useEffect(() => {
    if (reduced) return;
    let i = 0;
    let off = 0;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setPeekIdx(i++ % count);
      window.clearTimeout(off);
      off = window.setTimeout(() => setPeekIdx(null), 2600);
    }, 6000);
    return () => { window.clearInterval(id); window.clearTimeout(off); };
  }, [reduced, count]);

  return { openIdx, peekIdx, onOpen };
}

interface BoxProps {
  kind: "lixi" | "gift";
  id: number;
  // Chỉ số ưu đãi trong OFFERS
  offer: number;
  open: boolean;
  peek: boolean;
  align: "c" | "r";
  // Thẻ ưu đãi mở lên trên (mặc định) hoặc xuống dưới khi hộp nằm sát mép trên hero
  dir?: "up" | "down";
  // Màu thân hộp và nơ (chỉ hộp quà)
  colors?: [string, string];
  style: React.CSSProperties;
  onOpen: (id: number, open: boolean) => void;
}

// Một hộp ưu đãi: nhấn để mở hoặc đóng, rê chuột (máy có chuột) để mở nhanh
function OfferBox({ kind, id, offer, open, peek, align, dir = "up", colors = ["#C8312B", "#F5C24B"], style, onOpen }: BoxProps) {
  const o = OFFERS[offer];
  const stub = OFFER_STUBS[offer];
  const leaveTimer = useRef<number>(0);
  const canHover = typeof window !== "undefined" && window.matchMedia("(hover:hover)").matches;
  const svg = kind === "lixi" ? envelopeSvg(stub.value) : giftSvg(stub.value, colors[0], colors[1]);

  return (
    <div
      className="fx-box-wrap"
      style={style}
      onMouseEnter={canHover ? () => { window.clearTimeout(leaveTimer.current); onOpen(id, true); } : undefined}
      onMouseLeave={canHover ? () => { leaveTimer.current = window.setTimeout(() => onOpen(id, false), 280); } : undefined}
    >
      <button
        type="button"
        className={`fx-lixi${open ? " open" : ""}${peek ? " peek" : ""}`}
        aria-expanded={open}
        aria-label={`${kind === "lixi" ? "Mở lì xì" : "Mở hộp quà"}: ${o.title}`}
        onClick={(e) => { e.stopPropagation(); onOpen(id, !open); }}
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <div className={`fx-vc${open ? " open" : ""}`} data-al={align} data-dir={dir} role="group" aria-label="Ưu đãi trong hộp quà">
        <span className="fx-vc-tag">{kind === "lixi" ? "LÌ XÌ ĐẦU NĂM" : "QUÀ GIÁNG SINH"}</span>
        <b>{o.title}</b>
        <p>{o.desc}</p>
        <Link className="fx-vc-cta" to="/booking" tabIndex={open ? 0 : -1}>Đặt lịch khám</Link>
      </div>
    </div>
  );
}

function ChristmasDecor() {
  const { openIdx, peekIdx, onOpen } = useOfferBoxes(2);
  return (
    <div className={`fx-xmas${openIdx !== null ? " fx-open" : ""}`}>
      <Sparkles n={14} />
      <span className="fx-em" style={{ left: "50%", top: "9%" }}>🎅</span>
      <span className="fx-em" style={{ left: "50.5%", top: "66%", animationDelay: "-2.5s" }}>⛄</span>
      <span className="fx-em" style={{ right: "3%", top: "64%", animationDelay: "-3.5s" }}>🎄</span>
      <span className="fx-em" style={{ left: "3%", top: "3%", fontSize: 34, animationDelay: "-.8s" }}>⭐</span>
      <OfferBox kind="gift" id={0} offer={1} open={openIdx === 0} peek={peekIdx === 0} align="r" dir="down" colors={["#C8312B", "#F5C24B"]} style={{ right: "3%", top: "13%" }} onOpen={onOpen} />
      <OfferBox kind="gift" id={1} offer={0} open={openIdx === 1} peek={peekIdx === 1} align="c" colors={["#1F8A4C", "#E5333F"]} style={{ right: "34%", top: "68%" }} onOpen={onOpen} />
      <div className="fx-ground" />
    </div>
  );
}

// Bốn đèn lồng, mỗi đèn một chữ của lời chúc; top âm để mỗi đèn treo ở độ cao khác nhau
const LANTERNS = [
  { word: "Chúc", x: -132, w: 58, top: 0, swing: 4.2 },
  { word: "Mừng", x: -66, w: 52, top: -14, swing: 5 },
  { word: "Năm", x: 0, w: 58, top: -4, swing: 4.6 },
  { word: "Mới", x: 66, w: 52, top: -20, swing: 5.4 },
];

function TetDecor() {
  const { openIdx, peekIdx, onOpen } = useOfferBoxes(2);
  return (
    <div className={`fx-tet${openIdx !== null ? " fx-open" : ""}`}>
      <Sparkles n={12} />
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: FLOWER_DEFS }} />
      {/* Hai cành hoa đung đưa nhẹ như theo gió; gốc cành ở mép hero nên chỉ đầu cành lay */}
      <span className="fx-branch fx-branch-r" style={{ right: 0, top: 0 }} dangerouslySetInnerHTML={{ __html: branchSvg("fx-mai", MAI_POINTS, 330, 190) }} />
      <span className="fx-branch fx-branch-l" style={{ left: 0, top: 34 }} dangerouslySetInnerHTML={{ __html: branchSvg("fx-dao", DAO_POINTS, 250, 170, true) }} />
      {LANTERNS.map((l, i) => (
        <span
          key={l.word}
          className={`fx-lantern${i >= 2 ? " fx-hide-sm" : ""}`}
          style={{ left: `calc(50% + ${l.x}px)`, top: l.top, animationDuration: `${l.swing}s`, animationDelay: `${-i * 1.1}s`, ["--fx-d" as string]: `${-i * 0.7}s` }}
          dangerouslySetInnerHTML={{ __html: lanternSvg(l.w, l.word) }}
        />
      ))}
      <OfferBox kind="lixi" id={0} offer={0} open={openIdx === 0} peek={peekIdx === 0} align="c" style={{ right: "34%", top: "68%" }} onOpen={onOpen} />
      <OfferBox kind="lixi" id={1} offer={1} open={openIdx === 1} peek={peekIdx === 1} align="r" style={{ right: "3.5%", top: "56%" }} onOpen={onOpen} />
      <span className="fx-em" style={{ left: "49%", top: "70%", fontSize: 38, animationDelay: "-3.1s" }}>🪙</span>
    </div>
  );
}

export default function ThemeHeroDecor({ theme }: Props) {
  if (theme === "christmas") return <ChristmasDecor />;
  if (theme === "tet") return <TetDecor />;
  return null;
}
