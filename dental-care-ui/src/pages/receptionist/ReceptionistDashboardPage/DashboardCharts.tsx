import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ReceptionistPeakHours, ReceptionistWeeklyTrend } from "../../../types/dashboard";
import { chartTooltipStyle, formatDay } from "./dashboardUtils";

export default function DashboardCharts({ weekly, peak }: { weekly: ReceptionistWeeklyTrend; peak: ReceptionistPeakHours }) {
  const weeklyData = weekly.data.map(item => ({ ...item, label: formatDay(item.date) }));
  const peakData = peak.data.map(item => ({ ...item, label: formatDay(item.date) }));
  return <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
    <ChartCard title="Lịch hẹn 7 ngày gần nhất" empty={weeklyData.length === 0}><BarChart data={weeklyData}><CartesianGrid stroke="var(--color-neutral-200)" strokeDasharray="3 3" vertical={false}/><XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={10}/><YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} fontSize={11}/><Tooltip contentStyle={chartTooltipStyle}/><Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }}/><Bar name="Hoàn thành" dataKey="done" fill="var(--color-teal-500)" radius={[5,5,0,0]}/><Bar name="Không đến" dataKey="noShow" fill="var(--color-red-500)" radius={[5,5,0,0]}/></BarChart></ChartCard>
    <ChartCard title="Giờ cao điểm trong tuần" empty={peakData.length === 0}><BarChart data={peakData}><CartesianGrid stroke="var(--color-neutral-200)" strokeDasharray="3 3" vertical={false}/><XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={10}/><YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} fontSize={11}/><Tooltip contentStyle={chartTooltipStyle}/><Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }}/><Bar name="Buổi sáng" dataKey="morning" fill="var(--color-amber-400)" radius={[5,5,0,0]}/><Bar name="Buổi chiều" dataKey="afternoon" fill="var(--color-dental-500)" radius={[5,5,0,0]}/><Bar name="Buổi tối" dataKey="evening" fill="var(--color-teal-700)" radius={[5,5,0,0]}/></BarChart></ChartCard>
  </div>;
}

function ChartCard({ title, empty, children }: { title: string; empty: boolean; children: React.ReactElement }) { return <section className="card"><h2 className="mb-5 text-sm font-medium text-neutral-800 dark:text-neutral-100">{title}</h2>{empty ? <div className="flex h-[270px] flex-col items-center justify-center text-neutral-400"><span className="text-3xl">◎</span><p className="mt-2 text-sm">Chưa có dữ liệu trong tuần</p><p className="mt-1 text-xs">Dữ liệu mới sẽ hiển thị tại đây.</p></div> : <ResponsiveContainer width="100%" height={270}>{children}</ResponsiveContainer>}</section>; }
