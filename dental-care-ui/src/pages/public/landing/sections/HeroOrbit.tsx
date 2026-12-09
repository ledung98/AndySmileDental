// Hero trang chủ v3: tiêu đề chạy liên tục bên trái, trái tim 3D với khoáng chất bay theo quỹ đạo bên phải,
// dải tên dịch vụ chạy ngang ở đáy. Quỹ đạo tính bằng requestAnimationFrame, dừng khi hero khuất màn hình.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { HERO_SLOGANS } from "../constants";
import { useMedia, useNarrow, useReducedMotion } from "../useMedia";

const HEART = "/pic/63f860e459c178bed398aff5_intro-img.png";

interface Sat {
  kind: "min" | "ico";
  src?: string;
  width?: number;
  icon?: string;
  color?: string;
  title: string;
  desc: string;
  orbit: number;
  phase: number;
}

// Ba khoáng chất và năm biểu tượng giữ nguyên nội dung tooltip của hero cũ
const SATS: Sat[] = [
  { kind: "min", src: "/pic/63f86569a3a619be7df15c95_intro-decor-01.png", width: 104, title: "Calcium", desc: "Xây dựng và duy trì độ cứng của răng, xương hàm.", orbit: 0, phase: 0 },
  { kind: "min", src: "/pic/63f8656959c17852ce98e59a_intro-decor-03.png", width: 88, title: "Fluoride", desc: "Tăng cường men răng, ngăn ngừa sâu răng.", orbit: 0, phase: 2.1 },
  { kind: "min", src: "/pic/63f86568b2b2b13fbc8031e8_intro-decor-02.png", width: 70, title: "Phosphorus", desc: "Phối hợp với Calcium tái khoáng hóa men răng.", orbit: 0, phase: 4.2 },
  { kind: "ico", icon: "ph-tooth", color: "#0C9EE9", title: "Vệ sinh định kỳ", desc: "Lấy cao răng, đánh bóng răng 6 tháng một lần.", orbit: 1, phase: 0.6 },
  { kind: "ico", icon: "ph-sparkle", color: "#CA8A04", title: "Tẩy trắng răng", desc: "Làm trắng răng tại phòng khám trong một buổi.", orbit: 1, phase: 2.2 },
  { kind: "ico", icon: "ph-heart", color: "#EF4444", title: "Chăm sóc toàn diện", desc: "Theo dõi sức khỏe răng miệng lâu dài.", orbit: 1, phase: 3.8 },
  { kind: "ico", icon: "ph-shield-check", color: "#0A6EA8", title: "Cam kết an toàn", desc: "Dụng cụ vô trùng, bảo hành rõ ràng.", orbit: 1, phase: 5.4 },
  { kind: "ico", icon: "ph-syringe", color: "#A855F7", title: "Gây tê nhẹ nhàng", desc: "Gây tê kỹ trước thủ thuật để bạn thoải mái.", orbit: 2, phase: 1.2 },
];

// Bán kính tính theo bề rộng sân khấu; rot là góc nghiêng elip, speed âm thì quay ngược chiều
const ORBITS = [
  { rx: 0.48, ry: 0.16, rot: -14, speed: 0.32 },
  { rx: 0.4, ry: 0.13, rot: 10, speed: -0.44 },
  { rx: 0.32, ry: 0.095, rot: -30, speed: 0.6 },
];

const HOLD_MS = 3700;
const TIP_CYCLE_MS = 3200;

function Headline({ reduced }: { reduced: boolean }) {
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<"pre" | "in" | "out">(reduced ? "in" : "pre");
  const slogan = HERO_SLOGANS[index];
  const total = slogan.line1.length + slogan.line2.length;

  useEffect(() => {
    if (reduced) return;
    const timers = [
      window.setTimeout(() => setPhase("in"), 30),
      window.setTimeout(() => setPhase("out"), HOLD_MS),
      window.setTimeout(() => {
        setPhase("pre");
        setIndex((i) => (i + 1) % HERO_SLOGANS.length);
      }, HOLD_MS + 500 + total * 12),
    ];
    return () => timers.forEach(window.clearTimeout);
  }, [index, reduced, total]);

  // Mỗi từ bọc trong một khối không ngắt dòng, chỉ xuống dòng ở khoảng trắng giữa các từ
  const chars = (text: string, offset: number) => {
    let i = 0;
    return text.split(" ").map((word, w) => {
      const letters = [...word].map((c) => {
        const local = i++;
        const n = offset + local;
        const delay = phase === "in" ? n * 22 : phase === "out" ? n * 12 : 0;
        return (
          <span
            key={n}
            className={`ch ${phase === "in" ? "in" : phase === "out" ? "in out" : ""}`}
            style={{ transitionDelay: `${delay}ms`, ["--i" as string]: local }}
          >
            {c}
          </span>
        );
      });
      i++; // khoảng trắng cũng tính một nhịp trễ như bản mẫu
      return (
        <span key={w} aria-hidden>
          {w > 0 && " "}
          <span className="wd">{letters}</span>
        </span>
      );
    });
  };

  return (
    <>
      <h1 className="headline">
        <span className="sr-only">{`${slogan.line1} ${slogan.line2}`}</span>
        <span className="ln ln1" key={`a${index}`}>{chars(slogan.line1, 0)}</span>
        <span className="ln ln2" key={`b${index}`}>{chars(slogan.line2, slogan.line1.length)}</span>
      </h1>
      <div className="dots" aria-hidden>
        {HERO_SLOGANS.map((_, i) => (
          <i key={i === index ? `on${index}` : i} className={i === index && !reduced ? "on" : ""} />
        ))}
      </div>
    </>
  );
}

function OrbitStage({ reduced }: { reduced: boolean }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const satRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const holdRef = useRef(false);
  const [tip, setTip] = useState(0);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const narrow = useNarrow();
  const touch = useMedia("(hover: none)");

  // Hạt sáng: vị trí ngẫu nhiên tạo một lần
  const [sparks] = useState(() =>
    Array.from({ length: 14 }, (_, i) => ({
      left: 30 + Math.random() * 40,
      top: 45 + Math.random() * 35,
      size: 3 + Math.random() * 4,
      delay: i * 0.5,
    })),
  );

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Vòng quay quỹ đạo; rê chuột vào một vệ tinh thì giảm tốc dần về 0
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap || size.w === 0) return;
    const { w, h } = size;
    const cx = w / 2;
    const cy = h * 0.5;
    let visible = true;
    let raf = 0;
    let last = performance.now();
    let angle = 0;
    let speed = 1;

    const place = () => {
      SATS.forEach((s, i) => {
        const el = satRefs.current[i];
        if (!el) return;
        const o = ORBITS[s.orbit];
        const a = angle * o.speed + s.phase;
        const r = (o.rot * Math.PI) / 180;
        const ex = Math.cos(a) * o.rx * w * 1.05;
        const ey = Math.sin(a) * o.ry * w * 1.05;
        const x = cx + ex * Math.cos(r) - ey * Math.sin(r);
        const y = cy + ex * Math.sin(r) + ey * Math.cos(r);
        // sin(a) > 0 là nửa elip phía trước trái tim
        const depth = Math.sin(a);
        const scale = 0.78 + (depth + 1) * 0.16;
        el.style.transform = `translate(${x - el.offsetWidth / 2}px,${y - el.offsetHeight / 2}px) scale(${scale})`;
        // Vệ tinh đang mở tooltip luôn nổi lên trước và rõ nét để đọc được
        const front = depth > 0 || el.classList.contains("tip");
        el.style.zIndex = el.classList.contains("tip") ? "60" : depth > 0 ? "55" : "20";
        el.style.filter = front ? "none" : `blur(${(-depth * 1.2).toFixed(2)}px)`;
        el.style.opacity = front ? "1" : (0.7 + (1 + depth) * 0.3).toFixed(2);
        // Tooltip của vệ tinh sát mép thì dịch vào trong để không bị cắt ở cạnh sân khấu
        if (el.classList.contains("tip")) {
          const card = el.lastElementChild as HTMLElement | null;
          if (card) {
            const tw = card.offsetWidth * scale;
            const left = x - tw / 2;
            const shift = Math.max(8 - left, 0) + Math.min(w - 8 - (left + tw), 0);
            card.style.setProperty("--tx", `${shift / scale}px`);
          }
        }
      });
    };

    const frame = (now: number) => {
      const dt = Math.min(50, now - last) / 1000;
      last = now;
      speed += ((holdRef.current ? 0 : 1) - speed) * Math.min(1, dt * 4);
      angle += dt * speed;
      place();
      if (visible) raf = requestAnimationFrame(frame);
    };

    place();
    if (reduced) return;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) {
        last = performance.now();
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(frame);
      }
    });
    io.observe(wrap);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [size, reduced, narrow]);

  // Tooltip tự chuyển lần lượt qua từng vệ tinh khi không ai rê chuột
  useEffect(() => {
    if (reduced) return;
    const t = window.setInterval(() => {
      if (!holdRef.current) setTip((i) => (i + 1) % SATS.length);
    }, TIP_CYCLE_MS);
    return () => window.clearInterval(t);
  }, [reduced]);

  const onMove = (e: React.PointerEvent) => {
    if (reduced || e.pointerType !== "mouse" || !stageRef.current || !wrapRef.current) return;
    const r = wrapRef.current.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    stageRef.current.style.transform = `rotateY(${px * 14}deg) rotateX(${-py * 10}deg)`;
  };

  const ellipses = useMemo(() => {
    const { w, h } = size;
    if (!w) return null;
    return ORBITS.map((o, i) => (
      <ellipse
        key={i}
        className={i === 1 ? "dash" : ""}
        cx={w / 2}
        cy={h * 0.5}
        rx={o.rx * w * 1.05}
        ry={o.ry * w * 1.05}
        transform={`rotate(${o.rot} ${w / 2} ${h * 0.5})`}
      />
    ));
  }, [size]);

  const hold = (i: number) => {
    holdRef.current = true;
    setTip(i);
  };
  const release = () => {
    holdRef.current = false;
  };

  return (
    <div
      ref={wrapRef}
      className="stage-wrap"
      onPointerMove={onMove}
      onPointerLeave={() => { if (stageRef.current) stageRef.current.style.transform = ""; }}
    >
      <div ref={stageRef} className="stage">
        <svg className="orbits" viewBox={`0 0 ${size.w || 1} ${size.h || 1}`} aria-hidden>
          {ellipses}
        </svg>
        <div className="aura" />
        <div className="floor" />
        <div className="heart">
          <img src={HEART} alt="Trái tim xanh ôm chiếc răng trắng" />
          <div className="sheen" />
        </div>
        {SATS.map((s, i) => (
          <button
            key={s.title}
            ref={(el) => { satRefs.current[i] = el; }}
            type="button"
            className={`sat ${s.kind} ${tip === i ? "tip" : ""}`}
            aria-label={`${s.title}: ${s.desc}`}
            onMouseEnter={() => hold(i)}
            onMouseLeave={release}
            onFocus={() => hold(i)}
            onBlur={release}
            onClick={() => hold(i)}
          >
            {s.kind === "min" ? (
              <span className="bub" style={{ width: Math.round((s.width ?? 80) * (narrow ? 0.66 : 1)) }}>
                <img src={s.src} alt="" />
              </span>
            ) : (
              <span className="bub">
                <i className={`ph-duotone ${s.icon}`} style={{ color: s.color }} aria-hidden />
              </span>
            )}
            <span className="tipcard" aria-hidden>
              <b>{s.title}</b>
              {s.desc}
            </span>
          </button>
        ))}
        {!reduced &&
          sparks.map((p, i) => (
            <span
              key={i}
              className="spark"
              style={{ left: `${p.left}%`, top: `${p.top}%`, width: p.size, height: p.size, animationDelay: `${p.delay}s` }}
            />
          ))}
      </div>
      <div className="stage-hint">
        <i className="ph-bold ph-cursor-click" aria-hidden />
        {touch ? "Chạm vào từng khoáng chất" : "Rê chuột vào từng khoáng chất"}
      </div>
    </div>
  );
}

interface HeroOrbitProps {
  doctorCount: number | null;
  serviceCount: number | null;
  marquee: string[];
  // Trang trí theo theme lễ hội (Admin chọn), null khi dùng giao diện mặc định
  themeDecor?: ReactNode;
}

export default function HeroOrbit({ doctorCount, serviceCount, marquee, themeDecor }: HeroOrbitProps) {
  const reduced = useReducedMotion();
  const items = [...marquee, ...marquee];
  return (
    <section className="hero">
      <div className="wrap hero-grid">
        <div>
          <span className="kicker">
            <span className="dot" />
            Đang nhận lịch khám online
          </span>
          <Headline reduced={reduced} />
          <p className="lead">
            Từ lần đặt lịch đầu tiên đến khi hoàn tất điều trị, AndySmile đồng hành cùng bạn trong toàn bộ hành trình
            chăm sóc nụ cười.
          </p>
          <div className="hero-cta">
            <Link className="btn btn-primary btn-lg" to="/booking">
              Đặt lịch khám <i className="ph-bold ph-arrow-right ar" aria-hidden />
            </Link>
            <a className="btn btn-ghost btn-lg" href="#lich-trong">
              Xem giờ còn trống
            </a>
          </div>
          <dl className="facts">
            <div><dt>{doctorCount ?? "…"}</dt><dd>bác sĩ</dd></div>
            <div><dt>{serviceCount ?? "…"}</dt><dd>dịch vụ</dd></div>
            <div><dt>24/7</dt><dd>đặt lịch online</dd></div>
          </dl>
        </div>
        <OrbitStage reduced={reduced} />
      </div>
      {themeDecor}
      {marquee.length > 0 && (
        <div className="marquee" aria-hidden>
          <div className="mq-track">
            {items.map((t, i) => (
              <span key={i}>
                {t}
                <i className="ph-bold ph-tooth" />
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
