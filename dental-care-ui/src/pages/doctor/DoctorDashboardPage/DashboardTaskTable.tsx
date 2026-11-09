import { Clock } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { DoctorTodayPatient } from "../../../types/dashboard";
import { fmtTime, STATUS_MAP, TYPE_LABEL } from "./dashboardUtils";

export default function DashboardTaskTable({ patients }: { patients: DoctorTodayPatient[] }) {
  const navigate = useNavigate();
  return <section className="card overflow-x-auto p-0">
    <div className="px-5 pb-3 pt-5"><h2 className="text-sm font-medium text-neutral-800 dark:text-neutral-100">Bệnh nhân hôm nay</h2><p className="mt-1 text-xs text-neutral-500">Tự động cập nhật trạng thái mỗi 30 giây</p></div>
    {patients.length === 0 ? <div className="flex min-h-48 flex-col items-center justify-center gap-2 text-neutral-400"><Clock size={30}/><p className="text-sm">Hôm nay chưa có bệnh nhân trong lịch</p><p className="text-xs">Lịch mới sẽ tự động hiển thị tại đây.</p></div> : <table className="data-table w-full">
      <thead><tr><th>Giờ</th><th>Bệnh nhân</th><th>Loại</th><th>Dịch vụ</th><th>Phòng</th><th>Trạng thái</th><th>Hành động</th></tr></thead>
      <tbody>{patients.map(patient => { const status = STATUS_MAP[patient.bookingStatus] ?? { label: "Không rõ", cls: "badge" }; const action = patient.bookingStatus === 3 ? "Vào khám" : patient.bookingStatus === 4 || patient.bookingStatus === 7 ? "Xem hồ sơ" : "Xem chi tiết"; return <tr key={patient.bookingId} className={patient.bookingStatus === 3 ? "bg-dental-50/60" : ""}>
        <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-neutral-800">{fmtTime(patient.startTime)}</td><td className="px-4 py-3"><p className="text-sm font-medium text-neutral-800">{patient.patientName}</p><p className="text-xs text-neutral-500">{patient.patientCode}</p></td><td className="px-4 py-3"><span className="badge badge-neutral">{TYPE_LABEL[patient.bookingType] ?? "Khác"}</span></td><td className="px-4 py-3 text-sm text-neutral-600">{patient.serviceName}</td><td className="px-4 py-3 text-sm text-neutral-600">{patient.roomName || "Chưa xếp"}</td><td className="px-4 py-3"><span className={status.cls}>{status.label}</span></td><td className="px-4 py-3"><button className={`btn text-xs ${patient.bookingStatus === 3 ? "btn-primary" : "btn-secondary"}`} onClick={() => navigate(`/doctor/bookings/${patient.bookingId}`)}>{action}</button></td>
      </tr>; })}</tbody>
    </table>}
  </section>;
}
