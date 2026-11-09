import { CalendarDays, CircleDollarSign, ClipboardCheck, Stethoscope } from "lucide-react";
import type { DoctorTodayStats, DoctorTreatmentSummary } from "../../../types/dashboard";
import { formatCurrency, percentChange } from "./dashboardUtils";

interface Props { stats: DoctorTodayStats; treatment: DoctorTreatmentSummary }

export default function DashboardStatCards({ stats, treatment }: Props) {
  const cards = [
    { label: "Bệnh nhân hôm nay", value: stats.totalBookingsToday.toLocaleString("vi-VN"), note: `${stats.completedBookingsToday} đã khám / ${stats.waitingBookingsToday} đang chờ`, icon: CalendarDays },
    { label: "Buổi khám tháng này", value: stats.completedSessionsThisMonth.toLocaleString("vi-VN"), note: `${percentChange(stats.completedSessionsThisMonth, stats.completedSessionsLastMonth)}% so với tháng trước`, icon: Stethoscope },
    { label: "Kế hoạch đang theo dõi", value: treatment.activeTreatmentPlans.toLocaleString("vi-VN"), note: `${treatment.followUpsDueWithinSevenDays} cần tái khám trong 7 ngày`, icon: ClipboardCheck },
    { label: "Doanh thu đóng góp", value: formatCurrency(stats.contributedRevenueThisMonth), note: `${percentChange(stats.contributedRevenueThisMonth, stats.contributedRevenueLastMonth)}% so với tháng trước`, icon: CircleDollarSign },
  ];
  return <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
    {cards.map(({ label, value, note, icon: Icon }) => <section key={label} className="card min-h-36">
      <div className="mb-4 flex items-center justify-between"><p className="text-sm text-neutral-500">{label}</p><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-dental-50 text-dental-600"><Icon size={20}/></span></div>
      <p className="text-2xl font-medium text-neutral-800 dark:text-neutral-100">{value}</p><p className="mt-2 text-xs text-neutral-500">{note}</p>
    </section>)}
  </div>;
}
