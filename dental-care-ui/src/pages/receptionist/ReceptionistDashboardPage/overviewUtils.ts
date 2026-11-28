// Hàm tiện ích của trang Tổng quan lễ tân: tính phút trễ, phút chờ và gom bác sĩ trong ngày
import type { QueueEntrySummary, DoctorAvailabilitySignal } from "../../../types/queue";
import type { ReceptionistTimelineSlot } from "../../../types/dashboard";

// Số phút từ một mốc thời gian ISO đến hiện tại, không âm
export const minutesSince = (iso: string | null | undefined, now = Date.now()) =>
  iso ? Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000)) : 0;

// Số phút đã trễ so với giờ hẹn "HH:mm:ss" của hôm nay, âm nghĩa là chưa tới giờ
export const minutesLate = (startTime: string, now = new Date()) => {
  const [hour, minute] = startTime.split(":").map(Number);
  const start = new Date(now);
  start.setHours(hour, minute, 0, 0);
  return Math.floor((now.getTime() - start.getTime()) / 60_000);
};

// Chữ thời lượng dạng "1 giờ 10 phút" hoặc "25 phút"
export const formatMinutes = (minutes: number) => {
  if (minutes < 60) return `${minutes} phút`;
  // Chờ quá một ngày thì đếm theo ngày cho dễ đọc
  if (minutes >= 1440) return `${Math.floor(minutes / 1440)} ngày`;
  const hours = Math.floor(minutes / 60);
  return minutes % 60 ? `${hours} giờ ${minutes % 60} phút` : `${hours} giờ`;
};

export type DoctorState = "busy" | "ready" | "waiting" | "idle";

export interface DoctorToday {
  name: string;
  rooms: string[];
  state: DoctorState;
  currentPatient: string | null;
  queueCount: number;
  availableSlots: number;
}

// Gom thông tin từng bác sĩ trong ngày từ hàng chờ, ca đang khám, tín hiệu tiếp nhận và lịch hẹn hôm nay
export const buildDoctorsToday = (
  waiting: QueueEntrySummary[],
  called: QueueEntrySummary[],
  signals: DoctorAvailabilitySignal[],
  slots: ReceptionistTimelineSlot[],
): DoctorToday[] => {
  const map = new Map<string, DoctorToday>();
  const ensure = (name: string) => {
    if (!map.has(name)) map.set(name, { name, rooms: [], state: "idle", currentPatient: null, queueCount: 0, availableSlots: 0 });
    return map.get(name)!;
  };
  const addRoom = (doctor: DoctorToday, room: string | null) => {
    const trimmed = room?.trim();
    if (trimmed && !doctor.rooms.includes(trimmed)) doctor.rooms.push(trimmed);
  };
  slots.forEach(slot => slot.bookings.forEach(booking => { if (booking.doctorName) ensure(booking.doctorName); }));
  waiting.forEach(entry => { const doctor = ensure(entry.doctorName); doctor.queueCount += 1; addRoom(doctor, entry.roomName); });
  called.forEach(entry => { const doctor = ensure(entry.doctorName); doctor.currentPatient = entry.patientName; addRoom(doctor, entry.roomName); });
  signals.forEach(signal => { const doctor = ensure(signal.doctorName); doctor.availableSlots = signal.availableSlots; addRoom(doctor, signal.roomName); });
  map.forEach(doctor => {
    doctor.state = doctor.currentPatient ? "busy" : doctor.availableSlots > 0 ? "ready" : doctor.queueCount > 0 ? "waiting" : "idle";
  });
  const order: Record<DoctorState, number> = { ready: 0, busy: 1, waiting: 2, idle: 3 };
  return [...map.values()].sort((a, b) => order[a.state] - order[b.state] || a.name.localeCompare(b.name, "vi"));
};
