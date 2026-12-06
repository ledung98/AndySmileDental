// WhyUsSection — Brand Story section của Landing Page.
// Toàn bộ logic/state nằm trong useWhyUsStory, data tĩnh nằm trong constants.
// File này chỉ chứa JSX render.

import { useEffect, useRef } from "react";
// Phần kể chuyện giữ chữ mảnh (font-light) nên nạp thêm độ đậm 300 của Be Vietnam Pro, chỉ cho trang chủ
import "@fontsource/be-vietnam-pro/300.css";
import { useNavigate } from "react-router-dom";
import { STORY_CHAPTERS } from "../constants";
import { useWhyUsStory } from "./useWhyUsStory";

export default function WhyUsSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const navigate = useNavigate();

  const {
    audioRef,
    scene,
    chapterIdx,
    subPhase,
    counterValue,
    isPlaying,
    volume,
    muted,
    showVol,
    setShowVol,
    handleStartStory,
    handlePause,
    handleResumeOrReplay,
    handleVolumeChange,
    toggleMute,
  } = useWhyUsStory();

  const currentChapter = STORY_CHAPTERS[chapterIdx];

  // Cuộn khỏi phần kể chuyện khi đang phát thì tạm dừng cả lời kể lẫn nhạc,
  // người xem quay lại bấm "Tiếp tục" là chạy tiếp đúng chương đang dở
  const pauseRef = useRef(handlePause);
  useEffect(() => {
    pauseRef.current = handlePause;
  });
  useEffect(() => {
    if (!isPlaying) return;
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) pauseRef.current();
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [isPlaying]);

  return (
    <section
      ref={sectionRef}
      id="tai-sao-chon-chung-toi"
      aria-labelledby="why-us-heading"
      className="relative w-full h-screen overflow-hidden select-none why-us-bg-hue text-slate-900 font-sans"
    >
      {/* Import Font Cormorant Garamond phục vụ Heading Cinematic */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,600;0,700;1,400&display=swap');
        .font-serif-cinematic { font-family: 'Cormorant Garamond', Georgia, serif; }
        .font-sans-clean { font-family: var(--font-sans); }
      `}</style>

      {/* Film Grain siêu mịn — nhẹ hơn nhiều so với bản nền tối vì nền ở đây sáng */}
      <div className="absolute inset-0 z-20 pointer-events-none opacity-[0.05] mix-blend-multiply bg-[radial-gradient(#000_1px,transparent_1px)] [background-size:14px_14px]" />

      {/* Vignette 4 góc dịu, chỉ tối nhẹ viền để tạo chiều sâu, không đè lên nền sáng chính */}
      <div className="absolute inset-0 z-20 pointer-events-none bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(15,23,42,0.08)_100%)]" />

      {/* Subtle Ambient Background Gradient */}
      <div className="absolute inset-0 pointer-events-none opacity-60">
        <div className="absolute -top-1/3 left-1/4 w-150 h-150 bg-sky-100/40 rounded-full blur-[140px]" />
        <div className="absolute -bottom-1/3 right-1/4 w-150 h-150 bg-amber-50/50 rounded-full blur-[140px]" />
      </div>

      <audio ref={audioRef} src="/audio/bg-music.mp3" loop preload="auto" />

      {/* ==========================================
          SCENE 1: HERO OPENING SCREEN — căn lệch trái, không dồn giữa slide
         ========================================== */}
      {scene === "hero" && (
        <div className="absolute inset-0 flex items-center px-8 md:px-16 lg:px-24 z-10">
          <div className="max-w-2xl flex flex-col items-start text-left gap-8">
            <div className="flex items-center gap-3">
              <span className="w-8 h-px bg-sky-500" />
              <span className="text-xs uppercase tracking-[0.3em] font-medium text-sky-800">
                AndySmile Brand Story
              </span>
            </div>

            <h1
              id="why-us-heading"
              className="font-serif-cinematic text-5xl md:text-7xl font-semibold tracking-tight text-slate-900 leading-[1.1]"
            >
              Vì sao chọn <br />
              <span className="italic font-light text-slate-500">AndySmile?</span>
            </h1>

            <p className="font-sans-clean text-lg md:text-xl text-slate-600 font-light leading-relaxed max-w-lg border-l border-slate-300 pl-6">
              Điều gì khiến hơn{" "}
              <strong className="font-normal text-slate-900 border-b border-sky-400/60 pb-0.5">
                1.200 bệnh nhân
              </strong>{" "}
              quay trở lại và trao gửi niềm tin?
            </p>

            <p className="font-serif-cinematic text-lg md:text-xl text-slate-500 italic font-light">
              "Có lẽ... câu trả lời không nằm trong quảng cáo."
            </p>

            <button
              onClick={handleStartStory}
              className="mt-2 group relative inline-flex items-center gap-4 px-9 py-4 rounded-full bg-slate-900 text-amber-50 font-sans-clean font-light text-base tracking-wider hover:bg-sky-900 shadow-xl transition-all duration-500 hover:scale-105"
            >
              <span>TRẢI NGHIỆM CÂU CHUYỆN</span>
              <i className="ph-bold ph-arrow-right text-lg group-hover:translate-x-1 transition-transform" />
            </button>
          </div>
        </div>
      )}

      {/* ==========================================
          SCENE 2: OPENING DẪN DẮT — căn lệch trái
         ========================================== */}
      {scene === "opening" && (
        <div className="absolute inset-0 flex items-center px-8 md:px-16 lg:px-24 z-10">
          <div
            className={`max-w-3xl flex flex-col items-start text-left gap-6 transition-all duration-1000 ease-out ${
              subPhase === "in"
                ? "opacity-100 translate-x-0"
                : subPhase === "hold"
                  ? "opacity-100 translate-x-2"
                  : "opacity-0 -translate-x-10"
            }`}
          >
            <span className="text-xs uppercase tracking-[0.3em] text-sky-700 font-medium">
              Khởi đầu
            </span>
            <h2 className="font-serif-cinematic text-4xl md:text-6xl font-normal text-slate-900 leading-tight">
              Không phải vì những lời hứa xuông.
            </h2>
            <p className="font-sans-clean text-xl md:text-2xl text-slate-600 font-light leading-relaxed">
              Mà vì những giá trị chân thật... bạn có thể tự mình cảm nhận.
            </p>
          </div>
        </div>
      )}

      {/* ==========================================
          SCENE 3: BRAND CHAPTERS (Ken Burns Camera Motion)
         ========================================== */}
      {scene === "chapters" && currentChapter && (
        <div className="absolute inset-0">
          {/* Background Image với Ken Burns Zoom/Pan */}
          <div className="absolute inset-0 overflow-hidden">
            <img
              src={currentChapter.image}
              alt=""
              aria-hidden="true"
              className={`w-full h-full object-cover transition-transform duration-6000 ease-out ${
                subPhase !== "in"
                  ? currentChapter.motionClass
                  : "scale-100 translate-x-0 translate-y-0"
              }`}
            />
          </div>

          {/* Cinematic Overlay — đảm bảo độ đọc của chữ */}
          <div className="absolute inset-0 bg-linear-to-r from-[#faf8f5]/95 via-[#faf8f5]/80 to-transparent md:w-3/4" />
          <div className="absolute inset-0 bg-linear-to-t from-[#faf8f5]/90 via-transparent to-transparent" />

          {/* Chapter Number khổng lồ chìm phía sau text, mờ nhẹ hợp với nền sáng */}
          <div className="absolute top-1/2 left-4 md:left-10 -translate-y-1/2 pointer-events-none select-none z-0 opacity-[0.06]">
            <span className="font-serif-cinematic text-[20vw] font-bold text-slate-900 leading-none">
              0{chapterIdx + 1}
            </span>
          </div>

          {/* Chapter Text */}
          <div className="absolute inset-0 flex items-center justify-start px-8 md:px-24 max-w-5xl mx-auto z-10">
            <div
              className={`flex flex-col gap-6 max-w-xl transition-all duration-1000 ease-out ${
                subPhase === "in"
                  ? "opacity-100 translate-y-0"
                  : subPhase === "hold"
                    ? "opacity-100 translate-y-0"
                    : "opacity-0 -translate-y-8"
              }`}
            >
              <span className="text-xs uppercase tracking-[0.35em] text-sky-800 font-semibold">
                CHAPTER 0{chapterIdx + 1} — {currentChapter.subtitle}
              </span>

              <h2 className="font-serif-cinematic text-3xl md:text-5xl font-normal text-slate-900 leading-[1.2] whitespace-pre-line">
                {currentChapter.title}
              </h2>

              {/* Counter dành riêng cho Chapter 4 */}
              {currentChapter.isCounter && (
                <div className="my-2 flex items-baseline gap-3">
                  <span className="font-serif-cinematic text-6xl md:text-8xl font-bold text-sky-900 tracking-tight">
                    {counterValue.toLocaleString()}+
                  </span>
                  <span className="text-sm font-sans-clean uppercase tracking-widest text-slate-500">
                    Bệnh nhân tin chọn
                  </span>
                </div>
              )}

              <p className="font-sans-clean text-base md:text-lg text-slate-700 leading-relaxed font-light">
                {currentChapter.description}
              </p>
            </div>
          </div>

          {/* Chapter Progress Indicators */}
          <div className="absolute bottom-10 left-8 md:left-24 flex items-center gap-3 z-20">
            {STORY_CHAPTERS.map((ch, i) => (
              <div key={ch.id} className="flex flex-col gap-1">
                <div
                  className="h-1 rounded-full transition-all duration-700"
                  style={{
                    width: i === chapterIdx ? 40 : 12,
                    backgroundColor: i === chapterIdx ? "#0369a1" : "#cbd5e1",
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==========================================
          SCENE 4: STORY OUTRO — căn lệch trái, quote như một điểm nhấn đứng riêng
         ========================================== */}
      {scene === "outro" && (
        <div className="absolute inset-0 flex items-center px-8 md:px-16 lg:px-24 z-10">
          <div
            className={`max-w-2xl flex flex-col items-start text-left gap-6 transition-all duration-1000 ${
              subPhase === "in"
                ? "opacity-100 translate-y-0"
                : subPhase === "hold"
                  ? "opacity-100 translate-y-0 scale-[1.01]"
                  : "opacity-0 -translate-y-6"
            }`}
          >
            <span className="w-8 h-px bg-sky-500" />
            <h2 className="font-serif-cinematic text-3xl md:text-5xl font-normal text-slate-900 leading-relaxed italic">
              "Nụ cười đẹp nhất là nụ cười đến từ sự tự tin bên trong."
            </h2>
            <p className="font-sans-clean text-base uppercase tracking-[0.25em] text-sky-800">
              Cảm ơn bạn đã lắng nghe câu chuyện của AndySmile.
            </p>
          </div>
        </div>
      )}

      {/* ==========================================
          SCENE 5: HERO ENDING SCREEN — căn lệch trái
         ========================================== */}
      {scene === "ending" && (
        <div className="absolute inset-0 flex items-center px-8 md:px-16 lg:px-24 z-10">
          <div className="max-w-xl flex flex-col items-start text-left gap-8 animate-fade-in">
            <h2 className="font-serif-cinematic text-4xl md:text-6xl font-normal text-slate-900">
              Hãy viết tiếp câu chuyện cùng chúng tôi
            </h2>

            <p className="font-sans-clean text-base md:text-lg text-slate-600 font-light">
              Đội ngũ bác sĩ AndySmile luôn sẵn sàng lắng nghe và đồng hành cùng
              bạn.
            </p>

            <button
              onClick={() => navigate("/booking")}
              className="group inline-flex items-center gap-3 px-8 py-4 rounded-full bg-slate-900 text-amber-50 font-sans-clean text-sm tracking-wider hover:bg-sky-900 shadow-lg transition-all duration-500 hover:scale-105"
            >
              <span>ĐẶT LỊCH KHÁM NGAY</span>
              <i className="ph-bold ph-arrow-right text-base group-hover:translate-x-1 transition-transform" />
            </button>
          </div>
        </div>
      )}

      {/* ==========================================
          CONTROLS (Góc dưới phải)
         ========================================== */}
      {scene !== "hero" && (
        <div className="absolute bottom-8 right-8 md:right-12 z-30 flex items-center gap-3">
          <button
            onClick={isPlaying ? handlePause : handleResumeOrReplay}
            className="w-11 h-11 rounded-full flex items-center justify-center bg-white/90 hover:bg-white text-slate-800 shadow-md backdrop-blur-md border border-slate-200 transition-transform hover:scale-105"
            aria-label={isPlaying ? "Tạm dừng" : "Tiếp tục"}
          >
            <i
              className={`ph-bold text-base ${isPlaying ? "ph-pause" : "ph-play"}`}
            />
          </button>

          <div className="relative flex items-center">
            <button
              onClick={toggleMute}
              onMouseEnter={() => setShowVol(true)}
              onFocus={() => setShowVol(true)}
              className="w-11 h-11 rounded-full flex items-center justify-center bg-white/90 hover:bg-white text-slate-800 shadow-md backdrop-blur-md border border-slate-200 transition-transform hover:scale-105"
              aria-label={muted ? "Bật tiếng" : "Tắt tiếng"}
              aria-pressed={muted}
            >
              <i
                className={`ph-bold text-base ${
                  muted || volume === 0
                    ? "ph-speaker-slash"
                    : volume < 0.4
                      ? "ph-speaker-low"
                      : "ph-speaker-high"
                }`}
              />
            </button>

            <div
              onMouseLeave={() => setShowVol(false)}
              className={`overflow-hidden transition-all duration-300 ${
                showVol ? "max-w-30 opacity-100 ml-2" : "max-w-0 opacity-0"
              }`}
            >
              <div className="flex items-center px-3 py-2 rounded-full bg-white/90 shadow-md border border-slate-200">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={(e) =>
                    handleVolumeChange(parseFloat(e.target.value))
                  }
                  className="w-16 accent-sky-700 cursor-pointer"
                  aria-label="Âm lượng"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
