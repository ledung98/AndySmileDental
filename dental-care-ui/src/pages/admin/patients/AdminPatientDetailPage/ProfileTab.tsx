// Tab Thông tin: thông tin cá nhân đầy đủ, thống kê khoá mở khoá, nút khoá/mở khoá
import { Lock, Unlock } from "lucide-react";
import type { PatientDetailResponse } from "../../../../api/patientApi";
import { formatDate } from "../../../../utils/bookingUtils";

const GENDER_LABEL: Record<number, string> = { 0: "Nam", 1: "Nữ", 2: "Khác" };

interface Props {
  patient: PatientDetailResponse;
  onLockClick: () => void;
}

export default function ProfileTab({ patient, onLockClick }: Props) {
  return (
    <div className="space-y-5">
      {patient.accountId && (
        <div className="grid grid-cols-4 gap-4">
          <div className="card p-4 text-center space-y-1">
            <p className="text-2xl font-medium text-dental-700">{patient.cancelCount}</p>
            <p className="text-xs text-neutral-500">Lần tự huỷ lịch</p>
          </div>
          <div className="card p-4 text-center space-y-1">
            <p className={`text-2xl font-medium ${patient.noshowCount >= 2 ? "text-red-600" : "text-neutral-700"}`}>
              {patient.noshowCount}
            </p>
            <p className="text-xs text-neutral-500">Lần bỏ hẹn (tổng)</p>
          </div>
          <div className="card p-4 text-center space-y-1">
            <p className={`text-2xl font-medium ${patient.consecutiveNoshowCount >= 2 ? "text-amber-600" : "text-neutral-700"}`}>
              {patient.consecutiveNoshowCount}/3
            </p>
            <p className="text-xs text-neutral-500">Bỏ liên tiếp (khoá khi đủ 3)</p>
          </div>
          <div className="card p-4 text-center space-y-1">
            <p className="text-2xl font-medium text-neutral-700">{patient.noshowUnlockCount}</p>
            <p className="text-xs text-neutral-500">Lần đã mở khoá</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="card p-5 space-y-4">
          <h2 className="font-medium text-neutral-700 text-sm uppercase tracking-wide">Thông tin cá nhân</h2>
          <dl className="space-y-3 text-sm">
            {([
              ["Họ tên", patient.fullName],
              ["Giới tính", GENDER_LABEL[patient.gender ?? 0] ?? "—"],
              ["Ngày sinh", formatDate(patient.dateOfBirth)],
              ["SĐT", patient.phoneNumber ?? "—"],
              ["Email", patient.email ?? "—"],
              ["CCCD/CMND", patient.identityNumber ?? "—"],
              ["Nhóm máu", patient.bloodType ?? "—"],
              ["Ngày tạo hồ sơ", formatDate(patient.createdAt)],
            ] as [string, string][]).map(([label, value]) => (
              <div key={label} className="flex gap-2">
                <dt className="w-36 text-neutral-400 shrink-0">{label}</dt>
                <dd className="text-neutral-800 font-medium break-all">{value}</dd>
              </div>
            ))}
          </dl>
          {patient.accountId && (
            <div className="pt-3 border-t border-neutral-100">
              <button
                className={`btn ${patient.accountLocked ? "btn-primary" : "btn-danger"} flex items-center gap-2`}
                onClick={onLockClick}
              >
                {patient.accountLocked
                  ? <><Unlock size={15} /> Mở khoá</>
                  : <><Lock size={15} /> Khoá tài khoản</>}
              </button>
            </div>
          )}
        </div>

        <div className="card p-5 space-y-4">
          <h2 className="font-medium text-neutral-700 text-sm uppercase tracking-wide">Thông tin y tế</h2>
          <div className="space-y-3 text-sm">
            <div>
              <p className="text-neutral-400 mb-1">Dị ứng</p>
              <p className="text-neutral-800">
                {patient.allergyNote || <span className="text-neutral-300">Không có ghi chú</span>}
              </p>
            </div>
            <div>
              <p className="text-neutral-400 mb-1">Tiền sử bệnh</p>
              <p className="text-neutral-800">
                {patient.medicalHistory || <span className="text-neutral-300">Không có ghi chú</span>}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
