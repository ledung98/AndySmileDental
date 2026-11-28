import { AlertTriangle, CalendarCheck, CircleDollarSign, Stethoscope, UserRoundPlus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { ReceptionistCashierSummary, ReceptionistCheckinQueue, ReceptionistTodayTimeline } from "../../../types/dashboard";
import { formatCurrency, formatTime } from "./dashboardUtils";
import { formatDoctorName } from "../../../utils/formatUtils";

export function DashboardStatCards({ queue, cashier }: { queue: ReceptionistCheckinQueue; cashier: ReceptionistCashierSummary }) {
  const cards = [
    { label: "Chờ xác nhận đến khám", value: queue.waitingCheckIn, note: "Lịch đã xác nhận hôm nay", icon: CalendarCheck, danger: queue.waitingCheckIn > 5 },
    { label: "Đang khám", value: queue.inProgress, note: "Bệnh nhân đang được phục vụ", icon: Stethoscope },
    { label: "Hóa đơn chờ thu", value: cashier.pendingInvoices, note: formatCurrency(cashier.pendingAmount), icon: CircleDollarSign },
    { label: "Khách đến trực tiếp hôm nay", value: queue.walkInsToday, note: `Trung bình tuần ${queue.averageWalkInsPerDayThisWeek.toLocaleString("vi-VN")} lượt/ngày`, icon: UserRoundPlus },
  ];
  return <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">{cards.map(({ label, value, note, icon: Icon, danger }) =>
    <section key={label} className={`card min-h-36 ${danger ? "border-red-200 bg-red-50/60 dark:border-red-900/40 dark:bg-red-950/20" : ""}`}>
      <div className="mb-4 flex items-center justify-between"><p className="text-sm text-neutral-500">{label}</p><span className={`flex h-10 w-10 items-center justify-center rounded-xl ${danger ? "bg-red-100 text-red-600 dark:bg-red-950/40" : "bg-dental-50 text-dental-600 dark:bg-dental-950/30"}`}><Icon size={20}/></span></div>
      <p className="text-2xl font-medium text-neutral-800 dark:text-neutral-100">{value.toLocaleString("vi-VN")}</p><p className="mt-2 text-xs text-neutral-500">{note}</p>
    </section>)}</div>;
}

export function TimelineAndActions({ data }: { data: ReceptionistTodayTimeline }) {
  const navigate = useNavigate();
  const currentHour = new Date().getHours();
  return <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
    <section className="card xl:col-span-8"><h2 className="mb-5 text-sm font-medium text-neutral-800 dark:text-neutral-100">Lịch hẹn hôm nay theo giờ</h2>
      {data.slots.length === 0 ? <EmptyState icon="ph-calendar-blank" title="Hôm nay chưa có lịch hẹn" hint="Lịch mới sẽ tự động xuất hiện tại đây."/> : <div className="max-h-[430px] space-y-3 overflow-y-auto pr-1">{data.slots.map(slot => {
        const hour = Number(slot.startTime.slice(0, 2)); const active = hour === currentHour; const overdue = slot.bookings.some(item => item.overdue);
        return <button key={slot.startTime} onClick={() => navigate(`/receptionist/checkin?time=${formatTime(slot.startTime)}`)} className={`w-full rounded-2xl border p-4 text-left transition-colors ${overdue ? "border-red-200 bg-red-50/60 dark:border-red-900/40 dark:bg-red-950/20" : active ? "border-teal-400 bg-teal-50/60 dark:bg-teal-950/20" : "border-neutral-200 hover:border-dental-300"}`}>
          <div className="mb-2 flex items-center justify-between"><span className="font-medium text-neutral-800 dark:text-neutral-100">{formatTime(slot.startTime)} - {formatTime(slot.endTime)}</span><span className={overdue ? "badge badge-danger" : "badge badge-info"}>{slot.bookingCount} lịch</span></div>
          <div className="space-y-1">{slot.bookings.map(item => <p key={item.bookingId} className="flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-300">{item.overdue && <AlertTriangle size={14} className="shrink-0 text-red-500"/>}<span className="font-medium">{item.patientName}</span><span className="text-neutral-400">{item.serviceName}, {formatDoctorName(item.doctorName)}</span></p>)}</div>
        </button>;
      })}</div>}
    </section>
    <section className="card xl:col-span-4"><h2 className="mb-5 text-sm font-medium text-neutral-800 dark:text-neutral-100">Cần xử lý ngay</h2>
      {data.urgentActions.length === 0 ? <EmptyState icon="ph-check-circle" title="Không có việc khẩn" hint="Các việc quá hạn sẽ xuất hiện tại đây."/> : <div className="space-y-3">{data.urgentActions.map((item, index) => <div key={`${item.type}-${item.targetId}-${index}`} className="rounded-2xl border border-amber-200 bg-amber-50/60 p-3 dark:border-amber-900/40 dark:bg-amber-950/20"><p className="text-sm text-neutral-700 dark:text-neutral-200">{item.description}</p><div className="mt-3 flex items-center justify-between"><span className="text-xs text-neutral-500">Lịch {formatTime(item.appointmentTime)}</span><button className="btn btn-sm btn-primary" onClick={() => navigate(item.type === "OVERDUE_CHECKIN" ? `/receptionist/checkin?bookingId=${item.targetId}` : "/receptionist/checkin?tab=payments")}>{item.type === "OVERDUE_CHECKIN" ? "Xác nhận đã đến" : "Thu tiền"}</button></div></div>)}</div>}
    </section>
  </div>;
}

function EmptyState({ icon, title, hint }: { icon: string; title: string; hint: string }) { return <div className="flex min-h-44 flex-col items-center justify-center text-center text-neutral-400"><i className={`${icon} mb-2 text-3xl`}/><p className="text-sm font-medium text-neutral-600 dark:text-neutral-300">{title}</p><p className="mt-1 text-xs">{hint}</p></div>; }
