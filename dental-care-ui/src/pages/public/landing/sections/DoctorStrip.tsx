// Bác sĩ theo khoa: dải thẻ chân dung kéo ngang được, rê chuột hoặc focus vào thẻ thì lật ra mặt sau
// có số năm kinh nghiệm và các giờ trống gần nhất (bấm giờ là đặt đúng giờ đó)
import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { StaffResponse } from "../../../../types/doctor";
import type { BoardRow } from "../useLandingData";
import { hhmm, shortDay } from "../useLandingData";
import { departmentShort } from "../constants";

const TIMES_PER_CARD = 4;

interface DoctorStripProps {
  doctors: StaffResponse[];
  loading: boolean;
  departments: { name: string }[];
  board: BoardRow[];
  onPick: (row: BoardRow) => void;
}

export default function DoctorStrip({ doctors, loading, departments, board, onPick }: DoctorStripProps) {
  const [dept, setDept] = useState<string | null>(null);
  const current = dept ?? departments[0]?.name ?? null;
  const list = useMemo(() => doctors.filter((d) => d.departmentName === current), [doctors, current]);
  const stripRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number } | null>(null);

  if (!loading && doctors.length === 0) return null;

  return (
    <section className="block" id="bac-si" aria-labelledby="bac-si-title">
      <div className="wrap">
        <div className="shead">
          <div>
            <h2 id="bac-si-title">Gặp bác sĩ trước khi gặp ở ghế khám</h2>
            <p>Rê chuột hoặc chạm vào thẻ để lật: chuyên môn, số năm kinh nghiệm và giờ trống gần nhất.</p>
          </div>
          <Link className="link" to="/doctors">
            Xem tất cả bác sĩ <i className="ph-bold ph-arrow-right" aria-hidden />
          </Link>
        </div>
        <div className="chips" role="group" aria-label="Chuyên khoa">
          {departments.map((d) => (
            <button key={d.name} type="button" className="chip" aria-pressed={d.name === current} onClick={() => setDept(d.name)}>
              {departmentShort(d.name)}
            </button>
          ))}
        </div>
        <div
          ref={stripRef}
          className="strip"
          onPointerDown={(e) => {
            if (e.pointerType === "mouse" && stripRef.current) drag.current = { x: e.clientX, left: stripRef.current.scrollLeft };
          }}
          onPointerMove={(e) => {
            if (drag.current && stripRef.current) stripRef.current.scrollLeft = drag.current.left - (e.clientX - drag.current.x);
          }}
          onPointerUp={() => { drag.current = null; }}
          onPointerLeave={() => { drag.current = null; }}
        >
          {list.map((d) => {
            const times = board.filter((r) => r.doctor.staffId === d.staffId).slice(0, TIMES_PER_CARD);
            const profile = d.profileSlug ? `/doctors/${d.profileSlug}` : "/doctors";
            return (
              <div key={d.staffId} className="fcard" tabIndex={0} aria-label={`${d.fullName}, ${d.specialization ?? d.departmentName ?? ""}`}>
                <div className="fin">
                  <div className="face front">
                    {d.avatarUrl ? (
                      <img src={d.avatarUrl} alt={d.fullName} loading="lazy" draggable={false} />
                    ) : (
                      <div className="front-ph" aria-hidden><i className="ph-duotone ph-user" /></div>
                    )}
                    <div className="cap">
                      <b>{d.fullName}</b>
                      <span>{d.specialization ?? d.departmentName}</span>
                    </div>
                  </div>
                  <div className="face back">
                    <h3>{d.fullName}</h3>
                    <p className="sp">{d.specialization ?? d.departmentName}</p>
                    {d.experienceYears ? (
                      <>
                        <span className="yr">{d.experienceYears}</span>
                        <span className="yl">năm kinh nghiệm</span>
                      </>
                    ) : null}
                    <span className="nt">
                      {times.length ? `Giờ trống gần nhất, ${shortDay(times[0].slot.workDate)}` : "Chưa có giờ trống tuần này"}
                    </span>
                    <div className="tms">
                      {times.map((t) => (
                        <button
                          key={`${t.slot.doctorScheduleId}-${t.slot.startTime}`}
                          type="button"
                          onClick={() => onPick(t)}
                          aria-label={`Đặt ${t.slot.serviceName} lúc ${hhmm(t.slot.startTime)} ${shortDay(t.slot.workDate)}`}
                        >
                          {hhmm(t.slot.startTime)}
                        </button>
                      ))}
                    </div>
                    <Link className="prof" to={profile}>
                      Xem hồ sơ <i className="ph-bold ph-arrow-right" aria-hidden />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
