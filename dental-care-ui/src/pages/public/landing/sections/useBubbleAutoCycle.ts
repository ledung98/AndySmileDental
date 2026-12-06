// Tự mở tooltip của các icon hero lần lượt theo thứ tự ngẫu nhiên.
// - Thứ tự lấy theo "túi xáo trộn": hiện hết mọi icon rồi mới xáo lại, không icon nào lặp liền hai lần.
// - Rê chuột, focus hoặc chạm vào icon thì dừng tự chạy và hiện icon đó.
// - Rời icon một lúc (RESUME_MS) thì tự chạy lại; tạm dừng khi hero khuất màn hình hoặc tab bị ẩn.
import { useEffect, useRef, useState, type RefObject } from "react";

const STEP_MS = 3500;
const RESUME_MS = 4000;
// Rời icon rồi quay lại trong khoảng này thì không tắt tooltip, tránh chớp giật
const LEAVE_DELAY_MS = 120;

function shuffle<T>(list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function useBubbleAutoCycle(ids: readonly string[], sectionRef: RefObject<HTMLElement | null>) {
  const [autoId, setAutoId] = useState<string | null>(null);
  const [manualId, setManualId] = useState<string | null>(null);
  // Số lần người dùng rời icon; đổi giá trị để hẹn giờ tự chạy lại với độ trễ dài hơn
  const [resumeKey, setResumeKey] = useState(0);
  const [inView, setInView] = useState(true);
  const [tabHidden, setTabHidden] = useState(() => typeof document !== "undefined" && document.hidden);

  const bag = useRef<string[]>([]);
  const lastId = useRef<string | null>(null);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Hero khuất khỏi màn hình thì dừng, quay lại thì chạy tiếp
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, [sectionRef]);

  useEffect(() => {
    const onVisibility = () => setTabHidden(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const running = manualId === null && inView && !tabHidden && ids.length > 0;

  useEffect(() => {
    if (!running) return;
    const pick = () => {
      if (bag.current.length === 0) {
        let next = shuffle(ids);
        // Đầu túi mới không trùng icon vừa hiện
        if (next.length > 1 && next[0] === lastId.current) next = [...next.slice(1), next[0]];
        bag.current = next;
      }
      const id = bag.current.shift() ?? null;
      lastId.current = id;
      setAutoId(id);
    };
    // Lần đầu (hoặc sau khi người dùng vừa rời icon) chờ lâu hơn một nhịp rồi mới hiện
    let interval: ReturnType<typeof setInterval> | null = null;
    const first = setTimeout(() => {
      pick();
      interval = setInterval(pick, STEP_MS);
    }, resumeKey > 0 ? RESUME_MS : STEP_MS / 2);
    return () => {
      clearTimeout(first);
      if (interval) clearInterval(interval);
    };
  }, [running, ids, resumeKey]);

  useEffect(() => () => { if (leaveTimer.current) clearTimeout(leaveTimer.current); }, []);

  const enter = (id: string) => {
    if (leaveTimer.current) clearTimeout(leaveTimer.current);
    setAutoId(null);
    setManualId(id);
  };

  const leave = () => {
    if (leaveTimer.current) clearTimeout(leaveTimer.current);
    leaveTimer.current = setTimeout(() => {
      setManualId(null);
      setResumeKey((k) => k + 1);
    }, LEAVE_DELAY_MS);
  };

  // Tooltip đang hiện: người dùng chọn thì ưu tiên, không thì theo lượt tự chạy (chỉ khi đang chạy)
  const activeId = manualId ?? (running ? autoId : null);

  return { activeId, manualId, enter, leave };
}
