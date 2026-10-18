// useWhyUsStory — quản lý toàn bộ state và timeline animation cho WhyUsSection.
// Tách riêng khỏi JSX để WhyUsSection.tsx chỉ còn phần render.

import { useCallback, useEffect, useRef, useState } from "react";
import {
  MUSIC_FADE_STEPS,
  STORY_CHAPTERS,
  STORY_TIMINGS,
  type StoryScene,
} from "../constants";

export function useWhyUsStory() {
  // ── Refs (dùng trong closure của setTimeout/setInterval, không re-render) ──
  const audioRef = useRef<HTMLAudioElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fadeIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sceneRef = useRef<StoryScene>("hero");
  const chapterIdxRef = useRef(0);
  const volumeRef = useRef(0.6);

  // ── States ──
  const [scene, setScene] = useState<StoryScene>("hero");
  const [chapterIdx, setChapterIdx] = useState(0);
  const [subPhase, setSubPhase] = useState<"in" | "hold" | "out">("in");
  const [counterValue, setCounterValue] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.6);
  const [muted, setMuted] = useState(false);
  const [showVol, setShowVol] = useState(false);

  // Sync state + ref cùng lúc để closure trong setTimeout luôn đọc được giá trị mới nhất
  const setSceneSync = (s: StoryScene) => {
    sceneRef.current = s;
    setScene(s);
  };
  const setChapterIdxSync = (idx: number) => {
    chapterIdxRef.current = idx;
    setChapterIdx(idx);
  };

  const clearCurrentTimer = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  };
  const clearFadeInterval = () => {
    if (fadeIntervalRef.current) clearInterval(fadeIntervalRef.current);
  };

  // ── Audio Engine: fade-in khi bắt đầu phát ──
  const startMusic = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.ended || audio.paused) {
      audio.currentTime = 0;
      audio.volume = 0;
    }
    const targetVol = volumeRef.current;
    clearFadeInterval();
    const p = audio.play();
    if (p) {
      p.then(() => {
        let step = 0;
        fadeIntervalRef.current = setInterval(() => {
          step++;
          if (audio) {
            audio.volume = Math.min(
              (targetVol * step) / MUSIC_FADE_STEPS,
              targetVol,
            );
          }
          if (step >= MUSIC_FADE_STEPS) clearFadeInterval();
        }, 50);
      }).catch(() => {});
    }
  }, []);

  // Dừng nhạc và huỷ fade đang chạy
  const pauseMusic = useCallback(() => {
    clearFadeInterval();
    if (audioRef.current) audioRef.current.pause();
  }, []);

  // ── Counter animation: đếm từ 0 lên 1200 trong 2.5 giây (dành cho Chapter 4) ──
  const animateCounter = useCallback(() => {
    let current = 0;
    const target = 1200;
    const steps = 50;
    const increment = target / steps;
    const timer = setInterval(() => {
      current += increment;
      if (current >= target) {
        setCounterValue(target);
        clearInterval(timer);
      } else {
        setCounterValue(Math.floor(current));
      }
    }, 2500 / steps);
  }, []);

  // ── Timeline Engine ──

  // Cảnh kết thúc (Outro → Ending)
  const startOutroSequence = useCallback(() => {
    setSceneSync("outro");
    setSubPhase("in");
    timerRef.current = setTimeout(() => {
      setSubPhase("hold");
      timerRef.current = setTimeout(() => {
        setSubPhase("out");
        timerRef.current = setTimeout(() => {
          setSceneSync("ending");
          setIsPlaying(false);
          pauseMusic();
        }, STORY_TIMINGS.OUTRO_OUT);
      }, STORY_TIMINGS.OUTRO_HOLD);
    }, STORY_TIMINGS.OUTRO_IN);
  }, [pauseMusic]);

  // Vòng lặp các chapter: chạy tuần tự từ startIdx đến hết rồi chuyển Outro
  const startChaptersSequence = useCallback(
    (startIdx = 0) => {
      setSceneSync("chapters");

      const runChapter = (idx: number) => {
        if (idx >= STORY_CHAPTERS.length) {
          startOutroSequence();
          return;
        }
        setChapterIdxSync(idx);
        setSubPhase("in");

        // Kích hoạt counter nếu chapter có isCounter = true
        if (STORY_CHAPTERS[idx].isCounter) {
          setCounterValue(0);
          setTimeout(animateCounter, 400);
        }

        timerRef.current = setTimeout(() => {
          setSubPhase("hold");
          timerRef.current = setTimeout(() => {
            setSubPhase("out");
            timerRef.current = setTimeout(
              () => runChapter(idx + 1),
              STORY_TIMINGS.CHAPTER_OUT,
            );
          }, STORY_TIMINGS.CHAPTER_HOLD);
        }, STORY_TIMINGS.CHAPTER_IN);
      };

      runChapter(startIdx);
    },
    [animateCounter, startOutroSequence],
  );

  // Cảnh mở đầu dẫn dắt rồi chuyển vào chapters
  const startOpeningSequence = useCallback(() => {
    setSceneSync("opening");
    setSubPhase("in");
    timerRef.current = setTimeout(() => {
      setSubPhase("hold");
      timerRef.current = setTimeout(() => {
        setSubPhase("out");
        timerRef.current = setTimeout(
          () => startChaptersSequence(0),
          STORY_TIMINGS.OPENING_OUT,
        );
      }, STORY_TIMINGS.OPENING_HOLD);
    }, STORY_TIMINGS.OPENING_IN);
  }, [startChaptersSequence]);

  // ── Controls ──

  // Bắt đầu câu chuyện từ đầu
  const handleStartStory = () => {
    setIsPlaying(true);
    startMusic();
    startOpeningSequence();
  };

  // Tạm dừng timeline và nhạc
  const handlePause = () => {
    clearCurrentTimer();
    setIsPlaying(false);
    pauseMusic();
  };

  // Tiếp tục từ vị trí hiện tại hoặc phát lại từ đầu nếu đã kết thúc
  const handleResumeOrReplay = () => {
    setIsPlaying(true);
    startMusic();
    if (sceneRef.current === "ending" || sceneRef.current === "hero") {
      startOpeningSequence();
    } else if (sceneRef.current === "chapters") {
      startChaptersSequence(chapterIdxRef.current);
    } else {
      startOpeningSequence();
    }
  };

  // Thay đổi âm lượng qua slider
  const handleVolumeChange = (v: number) => {
    setVolume(v);
    volumeRef.current = v;
    setMuted(v === 0);
    if (audioRef.current) audioRef.current.volume = v;
  };

  // Bật/tắt mute nhanh
  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (audioRef.current) {
      audioRef.current.volume = next ? 0 : volumeRef.current;
    }
  };

  // Dọn dẹp timer/interval khi component unmount
  useEffect(() => {
    return () => {
      clearCurrentTimer();
      clearFadeInterval();
    };
  }, []);

  return {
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
  };
}
