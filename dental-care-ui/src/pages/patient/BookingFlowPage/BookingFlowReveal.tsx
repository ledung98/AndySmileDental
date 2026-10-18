import { useState, useEffect, useRef } from "react";

// Component hiệu ứng cuộn xuất hiện — mờ dần + trượt lên khi phần tử vào vùng nhìn thấy
// Dùng IntersectionObserver, chỉ kích hoạt 1 lần (unobserve ngay sau khi hiện)
interface RevealProps {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}

export default function BookingFlowReveal({
  children,
  delay = 0,
  className = "",
}: RevealProps) {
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
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-all duration-500 ease-out ${
        visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
      } ${className}`}
    >
      {children}
    </div>
  );
}
