// Bốn chặng một lần đến khám: chiếc răng chạy dọc đường cong theo vị trí cuộn trang, chặng đã qua thì chấm tô màu.
// Màn hẹp ẩn đường cong, các chặng thành danh sách dọc. Bên dưới là bốn cam kết.
import { useEffect, useRef } from "react";
import { COMMITMENTS, JOURNEY_STEPS } from "../constants";

// Đường cong trong khung 1000 x 340, kéo giãn theo bề rộng thật
const PATH = "M0,90 C120,20 230,20 333,90 S546,160 666,90 S880,20 1000,90";
const VIEW_H = 340;
const STOPS = [0.12, 0.38, 0.62, 0.88];

export default function JourneySection() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const travRef = useRef<HTMLDivElement>(null);
  const stationRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const path = pathRef.current;
    const trav = travRef.current;
    if (!wrap || !path || !trav) return;
    const L = path.getTotalLength();
    path.style.strokeDasharray = `${L}`;
    const desktop = () => getComputedStyle(trav).display !== "none";

    const place = () => {
      const r = wrap.getBoundingClientRect();
      stationRefs.current.forEach((s, i) => {
        if (!s) return;
        if (!desktop()) {
          s.style.left = "";
          return;
        }
        const q = path.getPointAtLength(L * STOPS[i]);
        s.style.left = `${(q.x * r.width) / 1000}px`;
        s.style.setProperty("--py", `${(q.y * r.height) / VIEW_H}px`);
      });
    };
    const progress = () => {
      if (!desktop()) return;
      const r = wrap.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.45)));
      path.style.strokeDashoffset = `${L * (1 - p)}`;
      const pt = path.getPointAtLength(L * p);
      trav.style.transform = `translate(${(pt.x * r.width) / 1000}px,${(pt.y * r.height) / VIEW_H}px)`;
      stationRefs.current.forEach((s, i) => s?.classList.toggle("reach", p >= STOPS[i]));
    };
    const onResize = () => {
      place();
      progress();
    };
    onResize();
    window.addEventListener("scroll", progress, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("scroll", progress);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <section className="block" id="hanh-trinh" aria-labelledby="hanh-trinh-title">
      <div className="wrap">
        <div className="shead">
          <div>
            <h2 id="hanh-trinh-title">Bốn chặng từ lúc đặt lịch tới khi ra về</h2>
            <p>Cuộn xuống để chiếc răng đi hết hành trình.</p>
          </div>
        </div>
        <div className="journey" ref={wrapRef}>
          <svg viewBox={`0 0 1000 ${VIEW_H}`} preserveAspectRatio="none" aria-hidden>
            <path className="jpath-bg" d={PATH} />
            <path ref={pathRef} className="jpath" d={PATH} />
          </svg>
          <div className="traveler" ref={travRef} aria-hidden>
            <i className="ph-bold ph-tooth" />
          </div>
          <ol className="stations">
            {JOURNEY_STEPS.map((s, i) => (
              <li key={s.title}>
                <div className="station" ref={(el) => { stationRefs.current[i] = el; }}>
                  <div className="pin" />
                  <div>
                    <span className="n">Chặng {i + 1}</span>
                    <h3>{s.title}</h3>
                    <p>{s.desc}</p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="promise" id="cam-ket">
          {COMMITMENTS.map((c) => (
            <div key={c.title}>
              <i className={`ph-duotone ${c.icon}`} aria-hidden />
              <h3>{c.title}</h3>
              <p>{c.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
