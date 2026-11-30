// Hook quan ly toan bo state va logic cua BatchSlotModal
// Tach ra khoi component de BatchSlotModal chi lo render JSX
import { useState } from "react";
import { toast } from "sonner";
import {
  createBatchSchedule,
  type DoctorScheduleResponse,
  type SlotInput,
  type BatchScheduleResult,
} from "../../../api/scheduleApi";
import { getErrorMessage } from "../../../utils/errorUtils";
import {
  SLOT_TEMPLATES,
  toISODate,
  getWeekRange,
  fmtDateShort,
  buildCalendarDays,
  type SlotTemplate,
} from "./constants";

export interface UseBatchSlotFormProps {
  open: boolean;
  preselectedDate: Date | null;
  existingSchedules: DoctorScheduleResponse[];
  onSaved: (result: BatchScheduleResult) => void;
  onClose: () => void;
}

export interface SessionMaxSlots {
  morning: number;
  afternoon: number;
  evening: number;
}

export function useBatchSlotForm({
  open,
  preselectedDate,
  existingSchedules,
  onSaved,
  onClose,
}: UseBatchSlotFormProps) {
  const [serviceId, setServiceId] = useState<number | "">("");
  const [roomId, setRoomId] = useState<string>("");
  const [selectedDates, setSelectedDates] = useState<Set<string>>(new Set());
  // Tap slot duoc chon: key = startTime
  const [selectedSlots, setSelectedSlots] = useState<Set<string>>(new Set());
  // So BN mac dinh theo tung ca buoi — ap dung khi submit
  const [sessionMaxSlots, setSessionMaxSlots] = useState<SessionMaxSlots>({
    morning: 5,
    afternoon: 5,
    evening: 5,
  });
  const [submitting, setSubmitting] = useState(false);

  const today = new Date();
  const [calYear, setCalYear] = useState(today.getFullYear());
  const [calMonth, setCalMonth] = useState(today.getMonth() + 1);

  // Reset form mỗi lần mở modal; bắt cạnh đóng sang mở ngay lúc render thay vì effect
  const [wasOpen, setWasOpen] = useState(false);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) {
      setServiceId("");
      setRoomId("");
      const init = new Set<string>();
      if (preselectedDate) init.add(toISODate(preselectedDate));
      setSelectedDates(init);
      setSelectedSlots(new Set());
      setSessionMaxSlots({ morning: 5, afternoon: 5, evening: 5 });
      setCalYear(preselectedDate ? preselectedDate.getFullYear() : today.getFullYear());
      setCalMonth(preselectedDate ? preselectedDate.getMonth() + 1 : today.getMonth() + 1);
    }
  }

  // Toggle 1 ngay trong mini calendar
  const toggleDate = (dateStr: string) => {
    setSelectedDates((prev) => {
      const next = new Set(prev);
      if (next.has(dateStr)) next.delete(dateStr);
      else next.add(dateStr);
      return next;
    });
  };

  // Toggle 1 slot chip
  const toggleSlot = (startTime: string) => {
    setSelectedSlots((prev) => {
      const next = new Set(prev);
      if (next.has(startTime)) next.delete(startTime);
      else next.add(startTime);
      return next;
    });
  };

  // Chon hoac bo chon tat ca slot trong 1 ca buoi
  const toggleSession = (session: SlotTemplate["session"]) => {
    const sessionSlots = SLOT_TEMPLATES.filter((t) => t.session === session);
    const allSelected = sessionSlots.every((t) => selectedSlots.has(t.startTime));
    setSelectedSlots((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        sessionSlots.forEach((t) => next.delete(t.startTime));
      } else {
        sessionSlots.forEach((t) => next.add(t.startTime));
      }
      return next;
    });
  };

  // Cap nhat so BN cho 1 ca buoi cu the
  const updateSessionMaxSlots = (
    session: keyof SessionMaxSlots,
    value: number
  ) => {
    setSessionMaxSlots((prev) => ({
      ...prev,
      [session]: Math.max(1, value),
    }));
  };

  // Dieu huong thang tren mini calendar
  const prevCalMonth = () => {
    if (calMonth === 1) { setCalYear((y) => y - 1); setCalMonth(12); }
    else setCalMonth((m) => m - 1);
  };

  const nextCalMonth = () => {
    if (calMonth === 12) { setCalYear((y) => y + 1); setCalMonth(1); }
    else setCalMonth((m) => m + 1);
  };

  // Tap ngay da co lich (bat ky buoi nao) de hien dot canh bao trong calendar
  const datesWithSchedule = new Set(existingSchedules.map((s) => s.workDate));

  // Tap ngay co slot bi tu choi
  const datesWithRejected = new Set(
    existingSchedules.filter((s) => s.confirmStatus === 3).map((s) => s.workDate)
  );

  // Thong tin theo buoi cho tung ngay da co lich — dung de hien dot mau
  const getDateSessionDots = (dateStr: string): SlotTemplate["session"][] => {
    const daySlots = existingSchedules.filter((s) => s.workDate === dateStr);
    const sessions = new Set<SlotTemplate["session"]>();
    daySlots.forEach((s) => {
      const t = s.startTime.slice(0, 5);
      if (t >= "08:00" && t < "11:00") sessions.add("morning");
      else if (t >= "13:00" && t < "17:00") sessions.add("afternoon");
      else if (t >= "18:00" && t < "20:00") sessions.add("evening");
    });
    return [...sessions];
  };

  // Thong ke tuan chua ngay preselectedDate
  const weekStats = (() => {
    if (!preselectedDate) return null;
    const { start, end } = getWeekRange(preselectedDate);
    const startStr = toISODate(start);
    const endStr = toISODate(end);
    const weekSlots = existingSchedules.filter(
      (s) => s.workDate >= startStr && s.workDate <= endStr
    );
    if (weekSlots.length === 0) return null;
    const totalHours = weekSlots.length * 0.5;
    const approved = weekSlots.filter((s) => s.confirmStatus === 2).length;
    const pending = weekSlots.filter((s) => s.confirmStatus === 1).length;
    const rejected = weekSlots.filter((s) => s.confirmStatus === 3).length;
    return {
      totalHours,
      approved,
      pending,
      rejected,
      fmtStart: fmtDateShort(start),
      fmtEnd: fmtDateShort(end),
    };
  })();

  const todayStr = toISODate(new Date());
  const calDays = buildCalendarDays(calYear, calMonth);
  const hasDateWithSchedule = [...selectedDates].some((d) => datesWithSchedule.has(d));
  const totalSlots = selectedDates.size * selectedSlots.size;

  const handleSubmit = async () => {
    if (!serviceId) { toast.error("Vui lòng chọn dịch vụ"); return; }
    if (!roomId) { toast.error("Vui lòng chọn phòng khám"); return; }
    if (selectedDates.size === 0) { toast.error("Vui lòng chọn ít nhất 1 ngày"); return; }
    if (selectedSlots.size === 0) { toast.error("Vui lòng chọn ít nhất 1 khung giờ"); return; }

    const pastDates = [...selectedDates].filter((d) => d < todayStr);
    if (pastDates.length > 0) {
      toast.error(`Có ${pastDates.length} ngày trong quá khứ, vui lòng bỏ chọn`);
      return;
    }

    // Tinh maxSlots cho moi slot dua vao ca buoi cua no
    const slots: SlotInput[] = [...selectedSlots].map((startTime) => {
      const tmpl = SLOT_TEMPLATES.find((t) => t.startTime === startTime)!;
      const maxSlots =
        tmpl.session === "morning"
          ? sessionMaxSlots.morning
          : tmpl.session === "afternoon"
          ? sessionMaxSlots.afternoon
          : sessionMaxSlots.evening;
      return { startTime, endTime: tmpl.endTime, maxSlots };
    });

    setSubmitting(true);
    try {
      const result = await createBatchSchedule({
        serviceId: serviceId as number,
        roomId: Number(roomId),
        workDates: [...selectedDates].sort(),
        slots,
      });
      onSaved(result);
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err, "Tạo lịch thất bại"));
    } finally {
      setSubmitting(false);
    }
  };

  return {
    // Form state
    serviceId, setServiceId,
    roomId, setRoomId,
    selectedDates,
    selectedSlots,
    sessionMaxSlots,
    submitting,
    // Calendar state
    calYear, calMonth, calDays, todayStr,
    prevCalMonth, nextCalMonth,
    // Computed
    datesWithSchedule,
    datesWithRejected,
    getDateSessionDots,
    weekStats,
    hasDateWithSchedule,
    totalSlots,
    // Actions
    toggleDate,
    toggleSlot,
    toggleSession,
    updateSessionMaxSlots,
    handleSubmit,
  };
}
