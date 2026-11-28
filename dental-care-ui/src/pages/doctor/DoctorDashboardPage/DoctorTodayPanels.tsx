// Phần đầu trang Tổng quan bác sĩ: số liệu nhanh, đang khám và tiếp theo kèm lưu ý lâm sàng, hàng chờ.
// Chỉ hiển thị thông tin; tiếp nhận và khám nằm ở trang Hàng đợi hôm nay.
import type { DoctorTodayPatient, DoctorTodayStats, DoctorTreatmentSummary } from "../../../types/dashboard";
import type { QueueEntrySummary } from "../../../types/queue";
import { fmtTime, TYPE_LABEL } from "./dashboardUtils";

// Số phút giữa một mốc ISO và hiện tại
export const minutesSince = (iso: string | null | undefined) =>
  iso ? Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60_000)) : 0;

// Tuổi tròn năm từ ngày sinh yyyy-MM-dd
const ageOf = (dateOfBirth: string | null | undefined) => {
  if (!dateOfBirth) return null;
  const birth = new Date(`${dateOfBirth}T00:00:00`);
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  if (now.getMonth() < birth.getMonth() || (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate())) age -= 1;
  return age >= 0 ? age : null;
};

const formatMinutes = (minutes: number) => minutes >= 60 ? `${Math.floor(minutes / 60)} giờ ${minutes % 60} phút` : `${minutes} phút`;

interface LiveProps { patients: DoctorTodayPatient[]; queue: QueueEntrySummary[]; stats: DoctorTodayStats; treatment: DoctorTreatmentSummary }

// Năm ô số liệu nhanh của ngày làm việc
export function DoctorLiveTiles({ patients, queue, stats }: LiveProps) {
  const done = patients.filter(patient => patient.bookingStatus === 4 || patient.bookingStatus === 7).length;
  const noShow = patients.filter(patient => patient.bookingStatus === 6).length;
  const longestWait = queue.reduce((max, entry) => Math.max(max, minutesSince(entry.enteredAt)), 0);
  const next = patients.filter(patient => patient.bookingStatus === 1 || patient.bookingStatus === 2).sort((a, b) => a.startTime.localeCompare(b.startTime))[0];
  const lastEnd = patients.reduce<string | null>((latest, patient) => {
    const end = patient.endTime ?? patient.startTime;
    return !latest || end > latest ? end : latest;
  }, null);
  const monthDiff = stats.completedSessionsThisMonth - stats.completedSessionsLastMonth;

  const tiles = [
    { label: "Bệnh nhân hôm nay", value: String(patients.length - noShow), sub: `${done} đã khám${noShow > 0 ? `, ${noShow} không đến` : ""}`, tone: "text-neutral-500" },
    { label: "Đang chờ tôi", value: String(queue.length), sub: queue.length > 0 ? `lâu nhất ${formatMinutes(longestWait)}` : "Hàng chờ trống", tone: longestWait >= 20 ? "font-medium text-amber-800" : "text-neutral-500" },
    { label: "Ca tiếp theo", value: next ? fmtTime(next.startTime) : "Không còn", sub: next ? `${next.patientName}${next.bookingStatus === 2 ? ", đã đến" : ""}` : "Đã hết lịch hôm nay", tone: "text-neutral-500" },
    { label: "Ca cuối kết thúc", value: lastEnd ? fmtTime(lastEnd) : "Chưa có lịch", sub: "theo lịch đã đặt", tone: "text-neutral-500" },
    { label: "Ca hoàn thành tháng này", value: String(stats.completedSessionsThisMonth), sub: `${monthDiff >= 0 ? "+" : ""}${monthDiff} so với tháng trước`, tone: monthDiff >= 0 ? "font-medium text-green-700" : "font-medium text-red-700" },
  ];

  return (
    <section aria-label="Tình hình hôm nay" className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(190px,1fr))]">
      {tiles.map(tile => (
        <div key={tile.label} className="card flex flex-col gap-1.5 p-4">
          <span className="text-[13px] font-medium text-neutral-500">{tile.label}</span>
          <span className="text-2xl font-medium leading-tight tabular-nums text-neutral-900">{tile.value}</span>
          <span className={`truncate text-[13px] ${tile.tone}`}>{tile.sub}</span>
        </div>
      ))}
    </section>
  );
}

// Nhãn lâm sàng: dị ứng tô đỏ, tiền sử bệnh tô vàng, loại lịch hẹn tô xanh
const clinicalFlags = (patient: DoctorTodayPatient) => {
  const flags: { text: string; className: string }[] = [];
  if (patient.allergyNote?.trim()) flags.push({ text: `Dị ứng: ${patient.allergyNote.trim()}`, className: "badge badge-danger" });
  else flags.push({ text: "Không ghi nhận dị ứng", className: "badge badge-neutral" });
  if (patient.medicalHistory?.trim()) flags.push({ text: `Tiền sử: ${patient.medicalHistory.trim()}`, className: "badge badge-warning" });
  flags.push({ text: TYPE_LABEL[patient.bookingType] ?? "Khám", className: "badge badge-info" });
  return flags;
};

// Khối đang khám và hai người tiếp theo, đưa lưu ý lâm sàng lên trước
export function DoctorFocusPanel({ patients }: { patients: DoctorTodayPatient[] }) {
  const current = patients.find(patient => patient.bookingStatus === 3) ?? null;
  const upcoming = patients
    .filter(patient => patient.bookingStatus === 2 || patient.bookingStatus === 1)
    .sort((a, b) => (a.bookingStatus === b.bookingStatus ? a.startTime.localeCompare(b.startTime) : b.bookingStatus - a.bookingStatus))
    .slice(0, current ? 2 : 3);
  const cards = [...(current ? [{ role: "Đang khám", patient: current }] : []), ...upcoming.map((patient, index) => ({ role: index === 0 ? "Tiếp theo" : "Sau đó", patient }))];

  return (
    <article aria-labelledby="focus-title" className="card flex min-w-0 flex-[999_1_560px] flex-col gap-3.5 p-5 md:p-6">
      <div>
        <h2 id="focus-title" className="text-base font-medium text-neutral-900">Đang khám và tiếp theo</h2>
        <p className="mt-1 text-[13px] text-neutral-500">Lưu ý lâm sàng lấy từ hồ sơ bệnh nhân: dị ứng, tiền sử bệnh</p>
      </div>
      {cards.length === 0 ? (
        <p className="rounded-xl bg-neutral-50 px-4 py-8 text-center text-sm text-neutral-500">Không có ca đang khám hoặc sắp tới.</p>
      ) : cards.map(({ role, patient }) => {
        const isCurrent = patient.bookingStatus === 3;
        const age = ageOf(patient.dateOfBirth);
        const timeText = isCurrent
          ? `Từ ${patient.inProgressAt ? patient.inProgressAt.slice(11, 16) : fmtTime(patient.startTime)} · ${formatMinutes(minutesSince(patient.inProgressAt))}`
          : patient.bookingStatus === 2 ? `Đã đến ${patient.checkedInAt ? patient.checkedInAt.slice(11, 16) : ""}` : `Hẹn ${fmtTime(patient.startTime)}`;
        return (
          <div key={patient.bookingId} className={`flex flex-col gap-2.5 rounded-2xl p-4 ${isCurrent ? "border-2 border-dental-700 bg-dental-50" : "border border-neutral-200"}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="text-xs font-medium uppercase tracking-wide text-neutral-500">{role}</span>
                <span className="text-[17px] font-medium text-neutral-900">
                  {patient.patientName}
                  <span className="ml-1.5 text-[13px] font-normal text-neutral-500">{age !== null ? `${age} tuổi · ` : ""}{patient.patientCode}</span>
                </span>
                <span className="text-[13px] text-neutral-600">{patient.serviceName}{patient.roomName ? ` · ${patient.roomName}` : ""}</span>
              </div>
              <span className={`${isCurrent ? "badge badge-info" : patient.bookingStatus === 2 ? "badge badge-success" : "badge badge-neutral"} shrink-0 tabular-nums`}>{timeText}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {clinicalFlags(patient).map(flag => <span key={flag.text} className={flag.className}>{flag.text}</span>)}
            </div>
          </div>
        );
      })}
    </article>
  );
}

// Danh sách hàng chờ của chính bác sĩ, có số thứ tự và thời gian đã chờ
export function DoctorQueueList({ queue }: { queue: QueueEntrySummary[] }) {
  return (
    <article aria-labelledby="my-queue-title" className="card flex min-w-0 flex-[1_1_320px] flex-col gap-2.5 p-5 md:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="my-queue-title" className="text-base font-medium text-neutral-900">Hàng chờ của tôi</h2>
        <span className="text-[13px] tabular-nums text-neutral-500">{queue.length} người</span>
      </div>
      {queue.length === 0 ? (
        <p className="rounded-xl bg-neutral-50 px-4 py-8 text-center text-sm text-neutral-500">Chưa có bệnh nhân nào đang chờ.</p>
      ) : (
        <ol className="m-0 flex list-none flex-col p-0">
          {queue.map(entry => {
            const waited = minutesSince(entry.enteredAt);
            return (
              <li key={entry.queueEntryId} className="grid grid-cols-[36px_minmax(0,1fr)] items-center gap-3 border-t border-neutral-100 py-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-dental-50 text-[13px] font-medium tabular-nums text-dental-700">{entry.queueNumber}</span>
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-sm font-medium text-neutral-900">{entry.patientName}</span>
                    {entry.priority && <span className="badge badge-warning">Ưu tiên</span>}
                    {entry.late && <span className="badge badge-danger">Đến muộn</span>}
                    {entry.walkIn && <span className="badge badge-info">Vãng lai</span>}
                  </span>
                  <span className={`text-xs tabular-nums ${waited >= 20 ? "font-medium text-amber-800" : "text-neutral-500"}`}>
                    Đã chờ {waited >= 1440 ? `${Math.floor(waited / 1440)} ngày` : formatMinutes(waited)}{entry.appointmentTime ? ` · hẹn ${fmtTime(entry.appointmentTime)}` : ""}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </article>
  );
}
