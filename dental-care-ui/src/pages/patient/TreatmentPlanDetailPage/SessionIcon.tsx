// SessionIcon: icon trạng thái từng buổi khám trong timeline TreatmentSession
// status 1 = DONE (CheckCircle2 teal), status 2 = SKIPPED (Circle xám), còn lại = PENDING (Clock vàng)

import { CheckCircle2, Clock, Circle } from "lucide-react";

interface SessionIconProps {
  status: number;
}

export default function SessionIcon({ status }: SessionIconProps) {
  if (status === 1) return <CheckCircle2 size={18} className="text-dental-500 shrink-0 mt-0.5" />;
  if (status === 2) return <Circle size={18} className="text-neutral-300 shrink-0 mt-0.5" />;
  return <Clock size={18} className="text-amber-400 shrink-0 mt-0.5" />;
}
