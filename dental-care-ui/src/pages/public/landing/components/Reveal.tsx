// ── Reveal ──
// Wrapper scroll-triggered fade-up dùng IntersectionObserver.
// Dùng chung trong mọi section của landing.
// Thêm hiệu ứng scroll reveal nâng cao → sửa ở đây, không đụng từng section.

import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";

interface RevealProps {
  children: React.ReactNode;
  delay?: number;       // ms delay trước khi bắt đầu animate
  className?: string;
  style?: CSSProperties;
}

export default function Reveal({ children, delay = 0, className = "", style }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.unobserve(el);
        }
      },
      { threshold: 0.15 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ ...style, transitionDelay: `${delay}ms` }}
      className={`transition-all duration-700 ease-out ${
        visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
      } ${className}`}
    >
      {children}
    </div>
  );
}
