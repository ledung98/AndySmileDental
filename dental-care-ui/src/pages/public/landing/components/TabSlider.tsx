// ── TabSlider ──
// Component tab có auto-slide, progress bar, dot navigation.
// Dùng cho ServicesSection và DoctorsSection.

import { useCallback, useEffect, useRef, useState } from "react";
import { AUTO_SLIDE_INTERVAL } from "../constants";

interface TabSliderProps<T extends { key: string | number; label: string; icon?: string; accent?: string }> {
  tabs: T[];
  children: (activeKey: string | number, animating: boolean, direction: "left" | "right") => React.ReactNode;
  autoInterval?: number;
}

export default function TabSlider<
  T extends { key: string | number; label: string; icon?: string; accent?: string }
>({ tabs, children, autoInterval = AUTO_SLIDE_INTERVAL }: TabSliderProps<T>) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [animating, setAnimating] = useState(false);
  const [direction, setDirection] = useState<"left" | "right">("right");
  const userPausedRef = useRef(false);
  const pauseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const goTo = useCallback(
    (nextIdx: number, dir: "left" | "right" = "right") => {
      if (animating) return;
      setDirection(dir);
      setAnimating(true);
      setTimeout(() => {
        setActiveIdx(nextIdx);
        setAnimating(false);
      }, 320);
    },
    [animating],
  );

  useEffect(() => {
    intervalRef.current = setInterval(() => {
      if (userPausedRef.current) return;
      setActiveIdx((prev) => {
        const next = (prev + 1) % tabs.length;
        setDirection("right");
        setAnimating(true);
        setTimeout(() => {
          setActiveIdx(next);
          setAnimating(false);
        }, 320);
        return prev;
      });
    }, autoInterval);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [tabs.length, autoInterval]);

  function handleTabClick(idx: number) {
    if (idx === activeIdx || animating) return;
    userPausedRef.current = true;
    if (pauseTimerRef.current) clearTimeout(pauseTimerRef.current);
    pauseTimerRef.current = setTimeout(() => {
      userPausedRef.current = false;
    }, 12000);
    goTo(idx, idx > activeIdx ? "right" : "left");
  }

  const activeTab = tabs[activeIdx];

  return (
    <div>
      {/* Tab bar */}
      <div className="flex flex-wrap gap-2 mb-8 border-b border-neutral-200">
        {tabs.map((tab, idx) => {
          const isActive = idx === activeIdx;
          return (
            <button
              key={tab.key}
              onClick={() => handleTabClick(idx)}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-all duration-300 rounded-t-lg ${
                isActive
                  ? `${tab.accent ?? "border-dental-500 text-dental-700"} bg-white`
                  : "border-transparent text-neutral-500 hover:text-neutral-700 hover:bg-neutral-50"
              }`}
            >
              {tab.icon && <i className={`${tab.icon} text-base`}></i>}
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Progress bar */}
      <div className="relative h-0.5 bg-neutral-100 rounded-full mb-8 overflow-hidden">
        <div
          key={`${activeIdx}-${animating}`}
          className="absolute inset-y-0 left-0 rounded-full"
          style={{
            background: "var(--color-dental-400)",
            width: "100%",
            transformOrigin: "left",
            animation: animating ? "none" : `progressBar ${autoInterval}ms linear forwards`,
          }}
        />
      </div>

      {/* Tab content */}
      <div className="relative overflow-hidden min-h-48">
        <div
          key={activeIdx}
          className="transition-all duration-300 ease-out"
          style={{ animation: animating ? "none" : `slideIn 0.32s ease-out` }}
        >
          {children(activeTab.key, animating, direction)}
        </div>
      </div>

      {/* Dots */}
      <div className="flex justify-center gap-2 mt-6">
        {tabs.map((_, idx) => (
          <button
            key={idx}
            onClick={() => handleTabClick(idx)}
            className={`rounded-full transition-all duration-300 ${
              idx === activeIdx ? "w-6 h-2" : "w-2 h-2 bg-neutral-300 hover:bg-neutral-400"
            }`}
            style={idx === activeIdx ? { background: "var(--color-dental-500)" } : {}}
          />
        ))}
      </div>
    </div>
  );
}
