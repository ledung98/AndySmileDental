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

  // Giới hạn độ trễ 400ms để danh sách dài không phải chờ gần 1 giây mới hiện thẻ cuối.
  // Người dùng bật giảm chuyển động thì hiện ngay, không trượt.
  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${Math.min(delay, 400)}ms` }}
      className={`transition-all duration-500 ease-out motion-reduce:transition-none motion-reduce:transform-none ${
        visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6 motion-reduce:opacity-100"
      } ${className}`}
    >
      {children}
    </div>
  );
}
