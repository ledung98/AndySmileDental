import { CalendarClock } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { DoctorUpcomingSessions } from "../../../types/dashboard";
import { fmtTime, PLAN_TYPE_LABEL } from "./dashboardUtils";

export default function DashboardSchedulePanel({ data }: { data: DoctorUpcomingSessions }) {
  const navigate = useNavigate(); const today = new Date(); today.setHours(0, 0, 0, 0);
  return <section className="card overflow-x-auto p-0"><div className="px-5 pb-3 pt-5"><h2 className="text-sm font-medium text-neutral-800 dark:text-neutral-100">Tái khám sắp tới</h2><p className="mt-1 text-xs text-neutral-500">Các buổi đã lên lịch trong 14 ngày tới</p></div>
    {data.sessions.length === 0 ? <div className="flex min-h-44 flex-col items-center justify-center gap-2 text-neutral-400"><CalendarClock size={30}/><p className="text-sm">Chưa có lịch tái khám sắp tới</p><p className="text-xs">Buổi được lên lịch sẽ hiển thị tại đây.</p></div> : <table className="data-table w-full"><thead><tr><th>Bệnh nhân</th><th>Loại kế hoạch</th><th>Tiến độ</th><th>Ngày tái khám</th><th>Hành động</th></tr></thead><tbody>{data.sessions.map(session => { const date = new Date(`${session.scheduledDate}T00:00:00`); const days = Math.round((date.getTime() - today.getTime()) / 86400000); return <tr key={`${session.treatmentPlanId}-${session.sessionOrder}`}><td className="px-4 py-3 text-sm font-medium text-neutral-800">{session.patientName}</td><td className="px-4 py-3"><span className="badge badge-info">{PLAN_TYPE_LABEL[session.planType] ?? "Khác"}</span></td><td className="px-4 py-3 text-sm text-neutral-600">Buổi {session.sessionOrder} / {session.totalSessions}</td><td className={`px-4 py-3 text-sm ${days <= 3 ? "font-medium text-red-600" : "text-neutral-600"}`}>{date.toLocaleDateString("vi-VN")} · {fmtTime(session.startTime)}</td><td className="px-4 py-3"><button className="btn btn-secondary text-xs" onClick={() => navigate(`/doctor/treatment-plans/${session.treatmentPlanId}`)}>Xem kế hoạch</button></td></tr>; })}</tbody></table>}
  </section>;
}
