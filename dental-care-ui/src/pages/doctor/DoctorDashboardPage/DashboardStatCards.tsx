// Hiển thị 4 thẻ thống kê nhanh đầu trang: chờ khám, đang khám, hoàn thành, chờ thanh toán
import type { BookingTaskResponse } from "../../../api/doctorBookingApi";

interface DashboardStatCardsProps {
  tasks: BookingTaskResponse[];
}

function StatCard({ label, value, cls }: { label: string; value: number; cls: string }) {
  return (
    <div className="card">
      <div className="text-xs text-neutral-500">{label}</div>
      <div className={`text-2xl font-medium mt-1 ${cls}`}>{value}</div>
    </div>
  );
}

export default function DashboardStatCards({ tasks }: DashboardStatCardsProps) {
  const countByStatus = (statuses: number[]) =>
    tasks.filter((t) => statuses.includes(t.bookingStatus)).length;

  const stats = [
    { label: "Chờ khám", value: countByStatus([0, 1, 2]), cls: "text-dental-700" },
    { label: "Đang khám", value: countByStatus([3]), cls: "text-amber-700" },
    { label: "Hoàn thành hôm nay", value: countByStatus([4]), cls: "text-dental-700" },
    { label: "Chờ thanh toán", value: countByStatus([7]), cls: "text-red-700" },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {stats.map((s) => (
        <StatCard key={s.label} {...s} />
      ))}
    </div>
  );
}
