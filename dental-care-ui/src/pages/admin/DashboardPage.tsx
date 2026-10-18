// Trang tổng quan hệ thống — Dashboard Admin
import { useEffect, useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
} from "recharts";
import { getDashboard } from "../../api/dashboardApi";
import PageHeader from "../../components/ui/PageHeader";
import type { DashboardResponse } from "../../types/dashboard";

const CardSkeleton = () => (
  <div className="card animate-pulse">
    <div className="flex items-start justify-between mb-4">
      <div className="h-3 w-28 rounded-lg bg-neutral-100 dark:bg-neutral-800" />
      <div className="w-10 h-10 rounded-xl bg-neutral-100 dark:bg-neutral-800" />
    </div>
    <div className="h-8 w-20 rounded-lg bg-neutral-100 dark:bg-neutral-800 mb-2" />
    <div className="h-2.5 w-16 rounded-lg bg-neutral-100 dark:bg-neutral-800" />
  </div>
);

const ChartSkeleton = () => (
  <div className="card animate-pulse">
    <div className="flex items-center justify-between mb-5">
      <div className="h-3.5 w-40 rounded-lg bg-neutral-100 dark:bg-neutral-800" />
      <div className="h-6 w-16 rounded-xl bg-neutral-100 dark:bg-neutral-800" />
    </div>
    <div className="h-52 rounded-xl bg-neutral-100 dark:bg-neutral-800" />
  </div>
);

const DoctorRowSkeleton = () => (
  <div className="flex items-center gap-3 py-3 px-5 border-b border-neutral-50 dark:border-neutral-800/50 last:border-0 animate-pulse">
    <div className="w-6 h-3 rounded bg-neutral-100 dark:bg-neutral-800 shrink-0" />
    <div className="w-10 h-10 rounded-full bg-neutral-100 dark:bg-neutral-800 shrink-0" />
    <div className="flex-1 h-3 rounded bg-neutral-100 dark:bg-neutral-800" />
    <div className="w-16 h-3 rounded bg-neutral-100 dark:bg-neutral-800" />
    <div className="w-20 h-3 rounded bg-neutral-100 dark:bg-neutral-800" />
  </div>
);

const EmptyChart = ({ text }: { text: string }) => (
  <div className="h-52 flex flex-col items-center justify-center gap-2">
    <svg
      className="w-10 h-10 text-neutral-200 dark:text-neutral-700"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
        d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
      />
    </svg>
    <p className="text-sm text-neutral-400 dark:text-neutral-500">{text}</p>
    <p className="text-xs text-neutral-400 dark:text-neutral-600">
      Dữ liệu mới sẽ hiển thị ở đây
    </p>
  </div>
);

interface StatCardProps {
  label: string;
  value: number;
  sub?: string;
  iconBg: string;
  iconColor: string;
  valueColor: string;
  accentBorder: string;
  icon: React.ReactNode;
}

const StatCard = ({
  label,
  value,
  sub,
  iconBg,
  iconColor,
  valueColor,
  accentBorder,
  icon,
}: StatCardProps) => (
  <div
    className={`card border-t-2 ${accentBorder} hover:shadow-sm transition-shadow`}
  >
    <div className="flex items-start justify-between mb-3">
      <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
        {label}
      </p>
      <div
        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}
      >
        <span className={iconColor}>{icon}</span>
      </div>
    </div>
    <p
      className={`text-[28px] font-medium leading-none mb-1.5 ${valueColor}`}
    >
      {value.toLocaleString("vi-VN")}
    </p>
    {sub && (
      <p className="text-xs text-neutral-400 dark:text-neutral-500">{sub}</p>
    )}
  </div>
);

const ICalendar = () => (
  <svg
    className="w-5 h-5"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    strokeWidth={1.8}
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
    />
  </svg>
);

const IClipboard = () => (
  <svg
    className="w-5 h-5"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    strokeWidth={1.8}
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
    />
  </svg>
);

const ICheck = () => (
  <svg
    className="w-5 h-5"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    strokeWidth={1.8}
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
    />
  </svg>
);

const IAlert = () => (
  <svg
    className="w-5 h-5"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    strokeWidth={1.8}
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
    />
  </svg>
);

const IStar = ({ className = "w-4 h-4" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 20 20" fill="currentColor">
    <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
  </svg>
);

const MEDALS = ["🥇", "🥈", "🥉"];
// Màu biểu đồ — dùng giá trị từ token hệ thống (dental brand + accent sky)
const BAR_COLORS = ["#4A90F5", "#5CC8F5", "#357BE0", "#7EADF8", "#A8C9FC"];

const fmtDate = (d: string) => {
  const p = d.split("-");
  return `${p[2]}/${p[1]}`;
};

// Kiểu dáng tooltip tương thích mượt mà với cả 2 chế độ Sáng/Tối qua việc dùng biến css đồng bộ hệ thống
// Tooltip Recharts nhận style qua JS object — phải đọc CSS variable thủ công thay vì dùng class Tailwind
const getTooltipStyle = (): React.CSSProperties => ({
  borderRadius: "12px",
  border: `1px solid ${getComputedStyle(document.documentElement).getPropertyValue("--color-neutral-200").trim() || "#e2e8f0"}`,
  backgroundColor: getComputedStyle(document.documentElement).getPropertyValue("--color-surface-raised").trim() || "#ffffff",
  color: getComputedStyle(document.documentElement).getPropertyValue("--color-neutral-800").trim() || "#1e293b",
  fontSize: 12,
  boxShadow: "0 4px 16px rgba(0,0,0,0.08)",
});

export default function DashboardPage() {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getDashboard()
      .then(setData)
      .catch(() =>
        setError("Không thể tải dữ liệu dashboard. Vui lòng thử lại."),
      )
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-5 animate-fadeIn">
        <div className="flex items-center justify-between">
          <div className="h-5 w-44 rounded-lg bg-neutral-200 dark:bg-neutral-800 animate-pulse" />
          <div className="h-4 w-36 rounded-lg bg-neutral-100 dark:bg-neutral-800/60 animate-pulse" />
        </div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ChartSkeleton />
          <ChartSkeleton />
        </div>
        <div className="card overflow-hidden animate-pulse p-0!">
          <div className="px-5 py-4 border-b border-neutral-100 dark:border-neutral-800">
            <div className="h-4 w-52 rounded-lg bg-neutral-100 dark:bg-neutral-800" />
          </div>
          {[...Array(4)].map((_, i) => (
            <DoctorRowSkeleton key={i} />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-red-200 dark:border-red-900/30 bg-red-50 dark:bg-red-950/20 p-5 text-sm text-red-600 dark:text-red-400 animate-fadeIn">
        {error ?? "Lỗi không xác định."}
      </div>
    );
  }

  const chartData = data.last7Days.map((d) => ({
    ...d,
    label: fmtDate(d.date),
  }));
  const total = data.paidBookingsThisMonth + data.unpaidBookingsThisMonth;
  const paidPct =
    total > 0 ? Math.round((data.paidBookingsThisMonth / total) * 100) : 0;

  return (
    <div className="space-y-6 animate-fadeIn">
      <PageHeader
        breadcrumb={[{ label: "Admin" }]}
        title="Tổng quan hệ thống"
        subtitle={new Date().toLocaleDateString("vi-VN", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
      />

      {/* 4 Stat Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Booking hôm nay"
          value={data.totalBookingsToday}
          sub="Trong ngày"
          iconBg="bg-dental-50 dark:bg-dental-950/40"
          iconColor="text-dental-600 dark:text-dental-400"
          valueColor="text-neutral-900 dark:text-neutral-50"
          accentBorder="border-t-dental-500 dark:border-t-dental-600"
          icon={<ICalendar />}
        />
        <StatCard
          label="Booking tháng này"
          value={data.totalBookingsThisMonth}
          sub={`Tháng ${new Date().getMonth() + 1}/${new Date().getFullYear()}`}
          iconBg="bg-accent-50 dark:bg-accent-950/40"
          iconColor="text-accent-600 dark:text-accent-400"
          valueColor="text-neutral-900 dark:text-neutral-50"
          accentBorder="border-t-accent-500 dark:border-t-accent-600"
          icon={<IClipboard />}
        />
        <StatCard
          label="Đã thanh toán"
          value={data.paidBookingsThisMonth}
          sub={`${paidPct}% tổng booking tháng`}
          iconBg="bg-green-50 dark:bg-green-950/40"
          iconColor="text-green-600 dark:text-green-400"
          valueColor="text-neutral-900 dark:text-neutral-50"
          accentBorder="border-t-green-500 dark:border-t-green-600"
          icon={<ICheck />}
        />
        <StatCard
          label="Chưa thanh toán"
          value={data.unpaidBookingsThisMonth}
          sub={`${100 - paidPct}% tổng booking tháng`}
          iconBg="bg-yellow-50 dark:bg-yellow-950/40"
          iconColor="text-yellow-600 dark:text-yellow-400"
          valueColor="text-neutral-900 dark:text-neutral-50"
          accentBorder="border-t-yellow-500 dark:border-t-yellow-600"
          icon={<IAlert />}
        />
      </div>

      {/* 2 Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Line chart — 7 ngày */}
        <div className="card">
          <div className="flex items-center justify-between mb-5">
            <p className="text-sm font-medium text-neutral-800 dark:text-neutral-200">
              Booking 7 ngày gần nhất
            </p>
            <span className="text-xs font-medium text-neutral-600 dark:text-neutral-400 bg-neutral-100 dark:bg-neutral-800 px-2.5 py-1 rounded-xl">
              Tổng: {data.last7Days.reduce((s, d) => s + d.count, 0)}
            </span>
          </div>
          {chartData.length === 0 ? (
            <EmptyChart text="Chưa có dữ liệu booking" />
          ) : (
            <ResponsiveContainer width="100%" height={210}>
              <LineChart
                data={chartData}
                margin={{ top: 4, right: 8, left: -24, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="var(--color-neutral-200, #f0f0f0)"
                  opacity={0.3}
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{
                    fontSize: 11,
                    fill: "var(--color-neutral-400, #a3a3a3)",
                  }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{
                    fontSize: 11,
                    fill: "var(--color-neutral-400, #a3a3a3)",
                  }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={getTooltipStyle()}
                  itemStyle={{ color: "var(--color-neutral-700)" }}
                  labelStyle={{
                    color: "var(--color-neutral-400)",
                    fontWeight: 500,
                  }}
                  formatter={(v) => [v, "Booking"]}
                  labelFormatter={(l) => `Ngày ${l}`}
                />
                <Line
                  type="monotone"
                  dataKey="count"
                  stroke="#4A90F5"
                  strokeWidth={2.5}
                  dot={{
                    r: 4,
                    fill: "var(--color-neutral-900, #fff)",
                    stroke: "#4A90F5",
                    strokeWidth: 2,
                  }}
                  activeDot={{ r: 6, fill: "#4A90F5" }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Bar chart — top khoa */}
        <div className="card">
          <p className="text-sm font-medium text-neutral-800 dark:text-neutral-200 mb-5">
            Top khoa theo booking tháng này
          </p>
          {data.topDepartments.length === 0 ? (
            <EmptyChart text="Chưa có dữ liệu khoa" />
          ) : (
            <ResponsiveContainer width="100%" height={210}>
              <BarChart
                data={data.topDepartments}
                layout="vertical"
                margin={{ top: 0, right: 16, left: 0, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="var(--color-neutral-200, #f0f0f0)"
                  opacity={0.3}
                  horizontal={false}
                />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{
                    fontSize: 11,
                    fill: "var(--color-neutral-400, #a3a3a3)",
                  }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="departmentName"
                  width={140}
                  tick={{
                    fontSize: 11,
                    fill: "var(--color-neutral-700, #525252)",
                  }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={getTooltipStyle()}
                  itemStyle={{ color: "var(--color-neutral-700)" }}
                  formatter={(v) => [v, "Booking"]}
                />
                <Bar dataKey="bookingCount" radius={[0, 8, 8, 0]}>
                  {data.topDepartments.map((_, i) => (
                    <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Top bác sĩ */}
      <div className="card p-0! overflow-hidden">
        <div className="px-5 py-4 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between">
          <p className="text-sm font-medium text-neutral-800 dark:text-neutral-200">
            Top bác sĩ theo đánh giá tháng này
          </p>
          <span className="text-xs font-medium text-neutral-400 dark:text-neutral-50">
            {data.topDoctors.length} bác sĩ
          </span>
        </div>
        {data.topDoctors.length === 0 ? (
          <div className="py-12 flex flex-col items-center gap-2">
            <IStar className="w-10 h-10 text-neutral-200 dark:text-neutral-700" />
            <p className="text-sm text-neutral-400 dark:text-neutral-500">
              Chưa có đánh giá trong tháng này
            </p>
            <p className="text-xs text-neutral-300 dark:text-neutral-600">
              Đánh giá từ bệnh nhân sẽ hiển thị ở đây
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table w-full">
              <thead>
                <tr>
                  <th className="w-16">#</th>
                  <th>Bác sĩ</th>
                  <th className="text-right">Điểm TB</th>
                  <th className="text-right hidden sm:table-cell">
                    Số đánh giá
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.topDoctors.map((doc, i) => (
                  <tr key={doc.staffId}>
                    <td>
                      {i < 3 ? (
                        <span className="text-base">{MEDALS[i]}</span>
                      ) : (
                        <span className="text-xs text-neutral-400 dark:text-neutral-500 font-medium">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                      )}
                    </td>
                    <td>
                      <div className="flex items-center gap-3">
                        {doc.avatarUrl ? (
                          <img
                            src={doc.avatarUrl}
                            alt={doc.fullName}
                            className="w-10 h-10 rounded-full object-cover border border-neutral-100 dark:border-neutral-800 shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-dental-50 dark:bg-dental-950/40 flex items-center justify-center shrink-0">
                            <span className="text-xs font-medium text-dental-600 dark:text-dental-400">
                              {doc.fullName.charAt(0).toUpperCase()}
                            </span>
                          </div>
                        )}
                        <span className="text-neutral-800 dark:text-neutral-200 font-medium">
                          {doc.fullName}
                        </span>
                      </div>
                    </td>
                    <td className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <span className="text-yellow-400">
                          <IStar />
                        </span>
                        <span className="font-medium text-neutral-800 dark:text-neutral-200">
                          {doc.averageRating.toFixed(1)}
                        </span>
                      </div>
                    </td>
                    <td className="text-right text-neutral-400 dark:text-neutral-500 hidden sm:table-cell">
                      {doc.totalRatings.toLocaleString("vi-VN")} đánh giá
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
