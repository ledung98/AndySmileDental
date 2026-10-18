// Bảng danh sách bệnh nhân — hỗ trợ isInitialLoad để chống giật khi refetch
// isInitialLoad=true: hiện skeleton toàn bảng
// isInitialLoad=false + loading=true: giữ rows cũ mờ opacity-40, không xóa DOM
import { useNavigate } from "react-router-dom";
import { Lock, Unlock, Users } from "lucide-react";
import TableSkeletonBody from "../../../../components/ui/TableSkeletonBody";
import type { PatientResponse } from "../../../../api/patientApi";

const GENDER_LABEL: Record<number, string> = { 0: "Nam", 1: "Nữ", 2: "Khác" };

const COLS = ["Mã BN", "Họ tên", "SĐT", "Email", "Giới tính", "Huỷ / Vắng", "Trạng thái", "Thao tác"];

interface PatientTableProps {
  patients: PatientResponse[];
  loading: boolean;
  isInitialLoad: boolean;
  basePath: string;
  onLock: (p: PatientResponse) => void;
}

export default function PatientTable({
  patients,
  loading,
  isInitialLoad,
  basePath,
  onLock,
}: PatientTableProps) {
  const navigate = useNavigate();

  return (
    <div
      className={`transition-opacity duration-200 ${
        !isInitialLoad && loading ? "opacity-40 pointer-events-none" : "opacity-100"
      }`}
    >
      <table className="data-table">
        <thead>
          <tr>
            {COLS.map((col) => (
              <th key={col}>{col}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {isInitialLoad ? (
            <TableSkeletonBody rows={6} cols={8} />
          ) : patients.length === 0 ? (
            <tr>
              <td colSpan={8}>
                <div className="rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 py-10 text-center mx-4 my-4">
                  <div className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center mx-auto mb-3">
                    <Users size={18} className="text-neutral-400" />
                  </div>
                  <p className="text-sm font-medium text-neutral-600">Không tìm thấy bệnh nhân nào</p>
                  <p className="text-xs text-neutral-400 mt-1">Thử thay đổi từ khoá tìm kiếm</p>
                </div>
              </td>
            </tr>
          ) : (
            patients.map((p) => (
              <tr
                key={p.patientId}
                className="cursor-pointer"
                onClick={() => navigate(`${basePath}/patients/${p.patientId}`)}
              >
                <td className="font-mono text-xs text-neutral-500">{p.patientCode}</td>
                <td className="font-medium text-dental-900">{p.fullName}</td>
                <td>{p.phoneNumber ?? <span className="text-neutral-300">—</span>}</td>
                <td>{p.email ?? <span className="text-neutral-300">—</span>}</td>
                <td>{GENDER_LABEL[p.gender] ?? "—"}</td>
                <td className="text-center">{p.cancelCount} / {p.noshowCount}</td>
                <td>
                  {!p.accountId ? (
                    <span className="badge badge-neutral">Vãng lai</span>
                  ) : p.accountLocked ? (
                    <span className="badge badge-danger">Đã khoá</span>
                  ) : (
                    <span className="badge badge-success">Hoạt động</span>
                  )}
                </td>
                <td onClick={(e) => e.stopPropagation()}>
                  {p.accountId && (
                    <button
                      className="btn btn-secondary btn-sm"
                      title={p.accountLocked ? "Mở khoá" : "Khoá tài khoản"}
                      onClick={() => onLock(p)}
                    >
                      {p.accountLocked ? <Unlock size={14} /> : <Lock size={14} />}
                    </button>
                  )}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
