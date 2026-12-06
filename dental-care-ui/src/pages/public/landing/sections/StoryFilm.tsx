// Câu chuyện "Vì sao chọn AndySmile?" dạng phim trình chiếu: màn mở, năm chương (chương 4 có bộ đếm 1.200), lời kết.
// Lời thoại lấy nguyên từ STORY_CHAPTERS; nhạc nền /audio/bg-music.mp3 tăng dần khi bấm xem, giảm dần khi kết thúc.
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { STORY_CHAPTERS } from "../constants";
import { useReducedMotion } from "../useMedia";

type Mode = "intro" | "playing" | "end";

const OPENING_MS = 4200;
const CHAPTER_MS = 6500;
const OUTRO_MS = 4800;
const MUSIC_VOLUME = 0.5;
const COUNTER_DIGITS = ["1", ".", "2", "0", "0"];

// "CHAPTER 02 / CÔNG NGHỆ" thành "Công nghệ"
const chapterName = (subtitle: string) => {
  const raw = (subtitle.split("/")[1] ?? subtitle).trim().toLocaleLowerCase("vi");
  return raw.charAt(0).toLocaleUpperCase("vi") + raw.slice(1);
};

interface Scene {
  id: string;
  ms: number;
  label: string;
  chapter?: number;
}

const SCENES: Scene[] = [
  { id: "open", ms: OPENING_MS, label: "Khởi đầu" },
  ...STORY_CHAPTERS.map((c, i) => ({
    id: `c${i}`,
    ms: CHAPTER_MS,
    label: `Chương ${i + 1}: ${chapterName(c.subtitle)}`,
    chapter: i,
  })),
  { id: "outro", ms: OUTRO_MS, label: "Lời kết" },
];

function Words({ text }: { text: string }) {
  return (
    <>
      {text.split("\n").map((line, li) => (
        <span key={li}>
          {li > 0 && <br />}
          {line.split(" ").map((w, i) => (
            <span key={i}>
              {i > 0 && " "}
              <span className="w" style={{ transitionDelay: `${(0.25 + i * 0.07).toFixed(2)}s` }}>
                {w}
              </span>
            </span>
          ))}
        </span>
      ))}
    </>
  );
}

export default function StoryFilm() {
  const reduced = useReducedMotion();
  const filmRef = useRef<HTMLElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const fadeRef = useRef<number | undefined>(undefined);
  const startRef = useRef(0);
  const leftRef = useRef<number | null>(null);
  const [mode, setMode] = useState<Mode>("intro");
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  // Bước của phim mà bộ đếm đã lăn; đổi cảnh thì tự về 0 vì không còn khớp bước
  const [countedStep, setCountedStep] = useState<number | null>(null);

  const scene = SCENES[step];
  const activeId = mode === "playing" ? scene.id : mode === "end" ? "end" : "intro";

  const fadeTo = (target: number, then?: () => void) => {
    const a = audioRef.current;
    if (!a) return;
    window.clearInterval(fadeRef.current);
    fadeRef.current = window.setInterval(() => {
      const next = a.volume + (target > a.volume ? 0.04 : -0.05);
      a.volume = Math.min(1, Math.max(0, next));
      if ((target > 0 && a.volume >= target) || (target === 0 && a.volume <= 0)) {
        window.clearInterval(fadeRef.current);
        then?.();
      }
    }, 80);
  };

  const stopMusic = () => fadeTo(0, () => audioRef.current?.pause());

  const go = (n: number) => {
    leftRef.current = null;
    setPaused(false);
    if (n >= SCENES.length) {
      setMode("end");
      stopMusic();
      return;
    }
    setStep(Math.max(0, n));
  };

  const start = () => {
    setMode("playing");
    setStep(0);
    setPaused(false);
    leftRef.current = null;
    filmRef.current?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    const a = audioRef.current;
    if (a) {
      a.volume = 0;
      a.currentTime = 0;
      a.play().then(() => fadeTo(MUSIC_VOLUME)).catch(() => { /* trình duyệt chặn tự phát thì phim vẫn chạy không nhạc */ });
    }
  };

  const close = () => {
    setMode("intro");
    stopMusic();
  };

  const togglePause = () => {
    if (!paused) {
      leftRef.current = (leftRef.current ?? scene.ms) - (performance.now() - startRef.current);
      setPaused(true);
      audioRef.current?.pause();
    } else {
      setPaused(false);
      audioRef.current?.play().catch(() => {});
    }
  };

  // Hẹn giờ sang cảnh sau; tạm dừng thì giữ phần thời gian còn lại
  useEffect(() => {
    if (mode !== "playing" || paused || reduced) return;
    startRef.current = performance.now();
    const t = window.setTimeout(() => go(step + 1), leftRef.current ?? SCENES[step].ms);
    return () => window.clearTimeout(t);
    // go chỉ đọc state qua setter, không cần đưa vào phụ thuộc
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, step, paused, reduced]);

  // Bộ đếm 1.200 lăn số sau khi chương 4 hiện được 0,4 giây
  const isCounter = mode === "playing" && STORY_CHAPTERS[scene.chapter ?? -1]?.isCounter === true;
  useEffect(() => {
    if (!isCounter) return;
    const t = window.setTimeout(() => setCountedStep(step), 400);
    return () => window.clearTimeout(t);
  }, [isCounter, step]);
  const counting = isCounter && countedStep === step;

  useEffect(() => () => window.clearInterval(fadeRef.current), []);

  const onKey = (e: React.KeyboardEvent) => {
    if (mode !== "playing") return;
    if (e.key === "ArrowRight") go(step + 1);
    if (e.key === "ArrowLeft") go(step - 1);
    if (e.key === "Escape") close();
  };

  const cls = (id: string) => `scene ${activeId === id ? "on" : ""}`;
  const hidden = (id: string) => activeId !== id;

  return (
    <section
      ref={filmRef}
      className={`film ${mode === "playing" ? "playing" : ""} ${paused ? "paused" : ""}`}
      aria-label="Câu chuyện AndySmile"
      onKeyDown={onKey}
    >
      <div className="bars" aria-hidden />
      <div className="grain" aria-hidden />

      <div className={`${cls("intro")} intro`} aria-hidden={hidden("intro")}>
        <div>
          <h2 className="serif">
            Vì sao chọn<em>AndySmile?</em>
          </h2>
          <p>Điều gì khiến hơn 1.200 bệnh nhân quay trở lại và trao gửi niềm tin?</p>
          <p className="q">"Có lẽ... câu trả lời không nằm trong quảng cáo."</p>
          <button type="button" className="play" onClick={start} aria-label="Xem câu chuyện, có âm thanh" tabIndex={hidden("intro") ? -1 : 0}>
            <svg viewBox="0 0 148 148" aria-hidden>
              <defs>
                <path id="lp-circ" d="M74,74 m-60,0 a60,60 0 1,1 120,0 a60,60 0 1,1 -120,0" />
              </defs>
              <text>
                <textPath href="#lp-circ">XEM CÂU CHUYỆN  •  BẬT ÂM THANH  •  </textPath>
              </text>
            </svg>
            <span className="core"><i className="ph-bold ph-play" aria-hidden /></span>
          </button>
        </div>
        <div className="reel" aria-hidden>
          {STORY_CHAPTERS.map((c, i) => (
            <figure
              key={c.id}
              style={{
                left: `${2 + i * 11}%`,
                top: `${10 + (i % 2) * 8}%`,
                transform: `rotate(${(i - 2) * 6}deg)`,
                zIndex: i === 2 ? 5 : 5 - Math.abs(i - 2),
              }}
            >
              <img src={c.image.replace("w=1920", "w=600")} alt="" loading="lazy" />
              <figcaption>{`Chương ${i + 1}: ${chapterName(c.subtitle)}`}</figcaption>
            </figure>
          ))}
        </div>
      </div>

      <div className={`${cls("open")} opening-s`} aria-hidden={hidden("open")}>
        <div>
          <h3 className="serif">Không phải vì những lời hứa xuông.</h3>
          <p>Mà vì những giá trị chân thật, bạn có thể tự mình cảm nhận.</p>
        </div>
      </div>

      {STORY_CHAPTERS.map((c, i) => (
        <div key={c.id} className={`${cls(`c${i}`)} chap`} aria-hidden={hidden(`c${i}`)}>
          <div className="bg" style={{ backgroundImage: `url('${c.image}')` }} />
          <div className="shade" />
          <span className="cnum" aria-hidden>{`0${i + 1}`}</span>
          <div className="ctext">
            <span className="csub">{`Chương ${i + 1}: ${chapterName(c.subtitle)}`}</span>
            {c.isCounter && (
              <div className="odo" aria-label="1.200">
                {COUNTER_DIGITS.map((d, k) =>
                  d === "." ? (
                    <span key={k} className="sep">.</span>
                  ) : (
                    <span key={k} className="col" style={{ transform: counting ? `translateY(-${d}em)` : undefined }}>
                      {Array.from({ length: 10 }, (_, n) => <span key={n}>{n}</span>)}
                    </span>
                  ),
                )}
              </div>
            )}
            <h3 className="ctitle serif"><Words text={c.title} /></h3>
            <p className="cdesc">{c.description}</p>
          </div>
        </div>
      ))}

      <div className={`${cls("outro")} outro-s`} aria-hidden={hidden("outro")}>
        <div>
          <blockquote>"Nụ cười đẹp nhất là nụ cười đến từ sự tự tin bên trong."</blockquote>
          <p>Cảm ơn bạn đã lắng nghe câu chuyện của AndySmile.</p>
        </div>
      </div>

      <div className={`${cls("end")} end-s`} aria-hidden={hidden("end")}>
        <div>
          <h3 className="serif">Câu chuyện tiếp theo là của bạn.</h3>
          <div className="row">
            <Link className="btn btn-lg btn-light" to="/booking" tabIndex={hidden("end") ? -1 : 0}>Đặt lịch khám</Link>
            <button type="button" className="btn btn-lg btn-outline-w" onClick={start} tabIndex={hidden("end") ? -1 : 0}>
              <i className="ph-bold ph-arrow-counter-clockwise" aria-hidden />
              Xem lại
            </button>
          </div>
        </div>
      </div>

      {mode === "playing" && (
        <div className="hud">
          <button type="button" className="hbtn" onClick={() => go(step - 1)} aria-label="Cảnh trước">
            <i className="ph-bold ph-skip-back" aria-hidden />
          </button>
          <button type="button" className="hbtn" onClick={togglePause} aria-label={paused ? "Phát tiếp" : "Tạm dừng"}>
            <i className={`ph-bold ${paused ? "ph-play" : "ph-pause"}`} aria-hidden />
          </button>
          <button type="button" className="hbtn" onClick={() => go(step + 1)} aria-label="Cảnh sau">
            <i className="ph-bold ph-skip-forward" aria-hidden />
          </button>
          <div className="segs" aria-hidden>
            {SCENES.map((s, i) => (
              <i
                key={i === step ? `on${step}` : s.id}
                className={i < step ? "done" : i === step ? "on" : ""}
                style={{ ["--d" as string]: `${s.ms}ms` }}
              />
            ))}
          </div>
          <span className="hlabel" aria-live="polite">{scene.label}</span>
          <button
            type="button"
            className="hbtn"
            onClick={() => {
              const a = audioRef.current;
              if (a) a.muted = !muted;
              setMuted(!muted);
            }}
            aria-label={muted ? "Bật âm thanh" : "Tắt âm thanh"}
          >
            <i className={`ph-bold ${muted ? "ph-speaker-slash" : "ph-speaker-high"}`} aria-hidden />
          </button>
          <button type="button" className="hbtn" onClick={close} aria-label="Đóng câu chuyện">
            <i className="ph-bold ph-x" aria-hidden />
          </button>
        </div>
      )}
      <audio ref={audioRef} src="/audio/bg-music.mp3" loop preload="none" />
    </section>
  );
}
