// Bảng giờ trống kiểu bảng giờ bay ở sân bay: chữ lật lách cách khi đổi trang hoặc đổi chuyên khoa.
// Bấm một dòng là đặt đúng giờ đó (lưu nháp đặt lịch như khối lịch ở trang bác sĩ).
import { useEffect, useRef, useState } from "react";
import type { BoardRow } from "../useLandingData";
import { hhmm, shortDay } from "../useLandingData";
import { useNarrow, useReducedMotion } from "../useMedia";
import { departmentShort } from "../constants";

const PER_PAGE = 6;
const MAX_PAGES = 8;
const PAGE_MS = 6000;
const FLAP_CHARS = "0123456789:ABCDEFGHIKLMNOPQRSTUVXY";

// Ô chữ lật: tự đổi chữ trực tiếp trên DOM để không render lại cả bảng mỗi 55ms
function Flap({ text, reduced }: { text: string; reduced: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Ô khoảng trắng giữa ngày và giờ chỉ là khe hở, không lật
    const cells = ([...el.children] as HTMLElement[]).filter((b) => !b.classList.contains("sp"));
    if (reduced) return;
    const timers: number[] = [];
    cells.forEach((b, i) => {
      const target = b.dataset.c ?? "";
      let n = 0;
      const max = 4 + Math.floor(Math.random() * 5) + Math.floor(i / 2);
      const tick = () => {
        if (n++ >= max) {
          b.textContent = target;
          b.classList.remove("f");
          return;
        }
        b.textContent = FLAP_CHARS[Math.floor(Math.random() * FLAP_CHARS.length)];
        b.classList.remove("f");
        void b.offsetWidth;
        b.classList.add("f");
        timers.push(window.setTimeout(tick, 55));
      };
      timers.push(window.setTimeout(tick, i * 18));
    });
    return () => {
      timers.forEach(window.clearTimeout);
      cells.forEach((b) => { b.textContent = b.dataset.c ?? ""; });
    };
  }, [text, reduced]);

  return (
    <span ref={ref} className="flap time" aria-hidden>
      {[...text].map((c, i) => {
        const ch = c === " " ? " " : c;
        return (
          <b key={i} data-c={ch} className={c === " " ? "sp" : undefined}>
            {ch}
          </b>
        );
      })}
    </span>
  );
}

interface SlotBoardProps {
  rows: BoardRow[];
  loading: boolean;
  departments: { name: string }[];
  onPick: (row: BoardRow) => void;
}

export default function SlotBoard({ rows, loading, departments, onPick }: SlotBoardProps) {
  const reduced = useReducedMotion();
  const narrow = useNarrow();
  const [dept, setDept] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [paused, setPaused] = useState(false);

  const list = dept ? rows.filter((r) => r.doctor.departmentName === dept) : rows;
  const pages = Math.min(MAX_PAGES, Math.max(1, Math.ceil(list.length / PER_PAGE)));
  const current = list.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);

  // Tự sang trang sau mỗi 6 giây; rê chuột hoặc focus vào bảng thì đứng lại cho dễ đọc
  useEffect(() => {
    if (reduced || paused || pages <= 1) return;
    const t = window.setTimeout(() => setPage((p) => (p + 1) % pages), PAGE_MS);
    return () => window.clearTimeout(t);
  }, [page, pages, paused, reduced]);

  const choose = (name: string | null) => {
    setDept(name);
    setPage(0);
  };

  return (
    <section className="block board-sec" id="lich-trong" aria-labelledby="lich-trong-title">
      <div className="wrap">
        <div className="shead">
          <div>
            <h2 id="lich-trong-title">Giờ còn trống, cập nhật theo lịch bác sĩ</h2>
            <p>
              Như bảng giờ ở sân bay: chọn chuyên khoa, thấy ngay bác sĩ, phòng và số chỗ còn lại. Bấm một dòng để đặt
              đúng giờ đó.
            </p>
          </div>
        </div>
        <div className="chips" role="group" aria-label="Lọc chuyên khoa">
          <button type="button" className="chip" aria-pressed={dept === null} onClick={() => choose(null)}>
            Tất cả
          </button>
          {departments.map((d) => (
            <button key={d.name} type="button" className="chip" aria-pressed={dept === d.name} onClick={() => choose(d.name)}>
              {departmentShort(d.name)}
            </button>
          ))}
        </div>

        <div
          className="board"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
        >
          <div className="brow head" aria-hidden>
            <span>Giờ khám</span><span>Bác sĩ</span><span>Dịch vụ</span><span>Phòng</span><span>Còn</span><span />
          </div>
          {loading ? (
            <p className="board-empty">Đang tải giờ trống của các bác sĩ…</p>
          ) : current.length === 0 ? (
            <p className="board-empty">
              {dept ? `Khoa ${dept} chưa có giờ trống trong 7 ngày tới. Chọn khoa khác hoặc xem tất cả.` : "Chưa có giờ trống trong 7 ngày tới. Bạn vẫn có thể đặt lịch cho các ngày sau."}
            </p>
          ) : (
            <ul className="brows">
              {current.map((r) => {
                const day = shortDay(r.slot.workDate);
                const time = hhmm(r.slot.startTime);
                const flap = narrow ? time : `${day.slice(3)} ${time}`;
                return (
                  <li key={`${r.slot.doctorScheduleId}-${r.slot.startTime}-${page}-${dept ?? ""}`}>
                    <button
                      type="button"
                      className="brow"
                      onClick={() => onPick(r)}
                      aria-label={`Đặt ${r.slot.serviceName} với ${r.doctor.fullName}, ${day} lúc ${time}, còn ${r.slot.remainingSlots} chỗ`}
                    >
                      <Flap text={flap} reduced={reduced} />
                      <span className="bdoc">
                        {r.doctor.avatarUrl ? <img src={r.doctor.avatarUrl} alt="" /> : <span className="bdoc-ph" aria-hidden><i className="ph-bold ph-user" /></span>}
                        <span>
                          {r.doctor.fullName}
                          {narrow && <small>{`${day}, còn ${r.slot.remainingSlots} chỗ`}</small>}
                        </span>
                      </span>
                      <span className="bsvc">{r.slot.serviceName}</span>
                      <span className="broom">{r.slot.roomName ?? "Phòng khám"}</span>
                      <span className={`left ${r.slot.remainingSlots <= 1 ? "low" : ""}`}>{r.slot.remainingSlots} chỗ</span>
                      <span className="go" aria-hidden><i className="ph-bold ph-arrow-right" /></span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div className="board-foot">
          <span>{loading ? "" : `${list.length} giờ còn trống trong 7 ngày tới`}</span>
          {pages > 1 && (
            <div className="pager" role="group" aria-label="Trang của bảng giờ">
              {Array.from({ length: pages }, (_, i) => (
                <button
                  key={i === page ? `on${page}` : i}
                  type="button"
                  className={i === page && !paused && !reduced ? "on" : i === page ? "cur" : ""}
                  aria-label={`Trang ${i + 1}`}
                  aria-current={i === page ? "true" : undefined}
                  onClick={() => setPage(i)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
