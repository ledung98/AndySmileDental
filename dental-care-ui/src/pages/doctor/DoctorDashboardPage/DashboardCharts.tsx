import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DoctorServiceDistribution, DoctorWeeklyStats } from "../../../types/dashboard";
import { chartTooltipStyle } from "./dashboardUtils";

const COLORS = ["#14b8a6", "#0ea5e9", "#f59e0b", "#8b5cf6", "#64748b"];
const TYPE_LABEL: Record<string, string> = {
  CONSULTATION: "Tư vấn",
  SINGLE: "Điều trị đơn lẻ",
  BRACES: "Niềng răng",
  IMPLANT: "Implant",
  FOLLOW_UP: "Tái khám định kỳ",
};

export default function DashboardCharts({ weekly, distribution }: { weekly: DoctorWeeklyStats; distribution: DoctorServiceDistribution }) {
  const weeklyData = weekly.data.map((item, index) => ({ ...item, label: `Tuần ${index + 1}` }));
  const distributionData = distribution.distributions.map(item => ({ ...item, label: TYPE_LABEL[item.type] ?? item.type }));
  return <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
    <section className="card"><h2 className="mb-5 text-sm font-medium text-neutral-800 dark:text-neutral-100">Số buổi khám 4 tuần gần nhất</h2>{weeklyData.length === 0 ? <EmptyChart message="Chưa có dữ liệu buổi khám"/> : <ResponsiveContainer width="100%" height={270}><BarChart data={weeklyData}><CartesianGrid stroke="var(--color-neutral-200)" strokeDasharray="3 3" vertical={false}/><XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11}/><YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} fontSize={11}/><Tooltip contentStyle={chartTooltipStyle}/><Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }}/><Bar name="Hoàn thành" dataKey="done" fill="#14b8a6" radius={[5, 5, 0, 0]}/><Bar name="Hủy / không đến" dataKey="cancelledOrNoShow" fill="#ef4444" radius={[5, 5, 0, 0]}/></BarChart></ResponsiveContainer>}</section>
    <section className="card"><h2 className="mb-5 text-sm font-medium text-neutral-800 dark:text-neutral-100">Phân bổ loại lịch hẹn tháng này</h2>{distributionData.length === 0 ? <EmptyChart message="Chưa có lịch hẹn trong tháng"/> : <ResponsiveContainer width="100%" height={270}><PieChart><Pie data={distributionData} dataKey="count" nameKey="label" innerRadius={65} outerRadius={95} paddingAngle={3}>{distributionData.map((item, index) => <Cell key={item.type} fill={COLORS[index % COLORS.length]}/>)}</Pie><Tooltip contentStyle={chartTooltipStyle}/><Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }}/></PieChart></ResponsiveContainer>}</section>
  </div>;
}

function EmptyChart({ message }: { message: string }) { return <div className="flex h-[270px] flex-col items-center justify-center gap-2 text-neutral-400"><span className="text-3xl">◎</span><p className="text-sm">{message}</p><p className="text-xs">Dữ liệu mới sẽ hiển thị tại đây.</p></div>; }
