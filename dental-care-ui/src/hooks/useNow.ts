import { useEffect, useState } from 'react';

// Trả về mốc thời gian hiện tại (ms) và tự làm mới theo chu kỳ, thay cho gọi Date.now() trực tiếp khi render
export default function useNow(intervalMs = 60_000): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);

  return now;
}
