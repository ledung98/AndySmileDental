// Tab hồ sơ bác sĩ — thông tin cá nhân, chuyên môn, khoá/mở khoá, chỉnh sửa
import { useState, useEffect } from "react";
import { Pencil, Lock, Unlock } from "lucide-react";
import DoctorEditForm from "../../../../components/shared/forms/DoctorEditForm";
import ConfirmModal from "../../../../components/shared/ConfirmModal";
import { getActiveDepartments } from "../../../../api/departmentApi";
import type { UpdateStaffRequest, StaffResponse } from "../../../../api/staffApi";
import type { DepartmentResponse } from "../../../../types/department";
import DialogA11y from "../../../../components/shared/DialogA11y";

const DEGREE_LABEL: Record<number, string> = {
  0: "Bác sĩ",
  1: "Chuyên khoa I",
  2: "Chuyên khoa II",
  3: "Thạc sĩ",
  4: "Tiến sĩ",
  5: "Giáo sư",
};

const GENDER_LABEL: Record<number, string> = { 0: "Nam", 1: "Nữ", 2: "Khác" };

function formatDate(val: string | null | undefined): string {
  if (!val) return "—";
  const d = new Date(val);
  if (isNaN(d.getTime())) return val;
  return d.toLocaleDateString("vi-VN");
}

function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3 items-center">
      <dt className="w-32 text-neutral-400 shrink-0 text-sm">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

interface Props {
  doctor: StaffResponse;
  submittingEdit: boolean;
  submittingLock: boolean;
  submittingActive: boolean;
  uploadingAvatar: boolean;
  handleUpdate: (form: UpdateStaffRequest) => Promise<boolean>;
  handleAvatarUpload: (e: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
  handleLockToggle: (isLocked: boolean) => Promise<boolean>;
  handleActiveToggle: (isActive: boolean) => Promise<boolean>;
}

export default function DoctorProfileTab({
  doctor,
  submittingEdit,
  submittingLock,
  submittingActive,
  uploadingAvatar,
  handleUpdate,
  handleAvatarUpload,
  handleLockToggle,
  handleActiveToggle,
}: Props) {
  const [showEdit, setShowEdit] = useState(false);
  const [showLockModal, setShowLockModal] = useState(false);
  const [showActiveModal, setShowActiveModal] = useState(false);
  const [editForm, setEditForm] = useState<UpdateStaffRequest | null>(null);
  const [departments, setDepartments] = useState<DepartmentResponse[]>([]);

  // Tải danh sách khoa để dùng trong dropdown form chỉnh sửa
  useEffect(() => {
    getActiveDepartments()
      .then((res) => setDepartments(res.data.data.content ?? []))
      .catch(() => {});
  }, []);

  // Điền sẵn dữ liệu hiện tại vào form trước khi mở modal chỉnh sửa
  const openEditModal = () => {
    setEditForm({
      fullName: doctor.fullName,
      phoneNumber: doctor.phoneNumber,
      email: doctor.email ?? "",
      gender: doctor.gender,
      degree: doctor.degree ?? 0,
      departmentId: doctor.departmentId ?? undefined,
      specialization: doctor.specialization ?? "",
      experienceYears: doctor.experienceYears ?? 0,
      hireDate: doctor.hireDate ?? "",
      identityNumber: doctor.identityNumber ?? "",
      bio: doctor.bio ?? "",
    });
    setShowEdit(true);
  };

  const onSubmitEdit = async () => {
    if (!editForm) return;
    const ok = await handleUpdate(editForm);
    if (ok) setShowEdit(false);
  };

  return (
    <div className="space-y-5">
      {/* Nút hành động nhóm */}
      <div className="flex flex-wrap items-center gap-2 justify-end">
        <button className="btn btn-secondary flex items-center gap-1.5" onClick={openEditModal}>
          <Pencil size={14} /> Chỉnh sửa thông tin
        </button>
        <button
          className={`btn ${doctor.active ? "btn-secondary" : "btn-primary"}`}
          onClick={() => setShowActiveModal(true)}
        >
          {doctor.active ? "Vô hiệu hoá" : "Kích hoạt"}
        </button>
        {doctor.accountId && (
          <button
            className={`btn ${doctor.accountLocked ? "btn-primary" : "btn-danger"} flex items-center gap-1.5`}
            onClick={() => setShowLockModal(true)}
          >
            {doctor.accountLocked
              ? <><Unlock size={14} /> Mở khoá</>
              : <><Lock size={14} /> Khoá TK</>}
          </button>
        )}
      </div>

      {/* Thông tin cá nhân và tài khoản */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="card p-5 space-y-3">
          <h2 className="text-xs font-medium text-neutral-400 uppercase tracking-widest pb-1 border-b border-neutral-100">
            Thông tin cá nhân
          </h2>
          <dl className="space-y-2.5 text-sm">
            {([
              ["Họ tên", doctor.fullName],
              ["Giới tính", GENDER_LABEL[doctor.gender] ?? "—"],
              ["Số điện thoại", doctor.phoneNumber],
              ["Email", doctor.email ?? "—"],
              ["CCCD / CMND", doctor.identityNumber ?? "—"],
              ["Ngày vào làm", formatDate(doctor.hireDate)],
              ["Ngày tạo hồ sơ", formatDate(doctor.createdAt)],
            ] as [string, string][]).map(([label, value]) => (
              <div key={label} className="flex gap-3">
                <dt className="w-32 text-neutral-400 shrink-0">{label}</dt>
                <dd className="text-neutral-800 font-medium break-all">{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="card p-5 space-y-3">
          <h2 className="text-xs font-medium text-neutral-400 uppercase tracking-widest pb-1 border-b border-neutral-100">
            Thông tin tài khoản
          </h2>
          <dl className="space-y-2.5 text-sm">
            <InfoRow label="Trạng thái nhân viên">
              <span className={`badge ${doctor.active ? "badge-success" : "bg-neutral-100 text-neutral-500"}`}>
                {doctor.active ? "Đang hoạt động" : "Vô hiệu hoá"}
              </span>
            </InfoRow>
            <InfoRow label="Trạng thái tài khoản">
              <span className={`badge ${doctor.accountLocked ? "badge-danger" : "badge-success"}`}>
                {doctor.accountLocked ? "Đang bị khoá" : "Đang mở"}
              </span>
            </InfoRow>
            {doctor.headOfDepartment && (
              <InfoRow label="Chức vụ">
                <span className="badge badge-warning">Trưởng khoa</span>
              </InfoRow>
            )}
            <InfoRow label="Mã nhân viên">
              <span className="font-mono text-xs text-neutral-500">{doctor.staffId}</span>
            </InfoRow>
          </dl>
        </div>
      </div>

      {/* Thông tin chuyên môn */}
      <div className="card p-5 space-y-4">
        <h2 className="text-xs font-medium text-neutral-400 uppercase tracking-widest pb-1 border-b border-neutral-100">
          Thông tin chuyên môn
        </h2>
        <div className="grid grid-cols-2 gap-x-8 gap-y-3 text-sm">
          {([
            ["Khoa phụ trách", doctor.departmentName ?? "—"],
            ["Học vị", DEGREE_LABEL[doctor.degree ?? 0] ?? "—"],
            ["Chuyên môn", doctor.specialization ?? "—"],
            ["Kinh nghiệm", doctor.experienceYears != null ? `${doctor.experienceYears} năm` : "—"],
          ] as [string, string][]).map(([label, value]) => (
            <div key={label} className="space-y-0.5">
              <p className="text-neutral-400 text-xs">{label}</p>
              <p className="text-neutral-800 font-medium">{value}</p>
            </div>
          ))}
        </div>
        {doctor.bio && (
          <div className="pt-3 border-t border-neutral-100 space-y-1.5">
            <p className="text-xs font-medium text-neutral-400 uppercase tracking-widest">Giới thiệu</p>
            <p className="text-sm text-neutral-700 leading-relaxed">{doctor.bio}</p>
          </div>
        )}
      </div>

      {/* Modal chỉnh sửa */}
      {showEdit && editForm && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 backdrop-blur-xs">
          <DialogA11y onClose={() => setShowEdit(false)} disableEscape={submittingEdit} />
          <div className="card w-full max-w-4xl shadow-xl flex flex-col max-h-[85vh] p-0 overflow-hidden">
            <div className="p-4 border-b border-neutral-100">
              <h2 className="text-base font-semibold text-neutral-800">
                Chỉnh sửa thông tin — {doctor.fullName}
              </h2>
            </div>
            <div className="p-4 overflow-y-auto flex-1">
              <DoctorEditForm
                form={editForm}
                onChange={setEditForm}
                doctor={doctor}
                departments={departments}
                uploadingAvatar={uploadingAvatar}
                onAvatarChange={handleAvatarUpload}
              />
            </div>
            <div className="p-4 border-t border-neutral-100 flex justify-end gap-2 bg-neutral-50 rounded-b-xl">
              <button onClick={() => setShowEdit(false)} className="btn btn-secondary" disabled={submittingEdit}>
                Huỷ
              </button>
              <button onClick={onSubmitEdit} disabled={submittingEdit} className="btn btn-primary disabled:opacity-50">
                {submittingEdit ? "Đang lưu..." : "Lưu thay đổi"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showLockModal && (
        <ConfirmModal
          title={doctor.accountLocked ? "Mở khoá tài khoản" : "Khoá tài khoản"}
          message={
            doctor.accountLocked
              ? "Bác sĩ sẽ có thể đăng nhập và sử dụng hệ thống trở lại."
              : "Bác sĩ sẽ không thể đăng nhập sau khi bị khoá."
          }
          confirmLabel={doctor.accountLocked ? "Xác nhận mở khoá" : "Xác nhận khoá"}
          confirmVariant={doctor.accountLocked ? "primary" : "danger"}
          submitting={submittingLock}
          onConfirm={async () => {
            const ok = await handleLockToggle(doctor.accountLocked);
            if (ok) setShowLockModal(false);
          }}
          onCancel={() => setShowLockModal(false)}
        />
      )}

      {showActiveModal && (
        <ConfirmModal
          title={doctor.active ? "Vô hiệu hoá nhân viên" : "Kích hoạt nhân viên"}
          message={
            doctor.active
              ? "Bác sĩ sẽ không xuất hiện trong hệ thống đặt lịch và không nhận bệnh nhân mới."
              : "Bác sĩ sẽ được kích hoạt và có thể nhận bệnh nhân trở lại."
          }
          confirmLabel={doctor.active ? "Xác nhận vô hiệu hoá" : "Xác nhận kích hoạt"}
          confirmVariant={doctor.active ? "danger" : "primary"}
          submitting={submittingActive}
          onConfirm={async () => {
            const ok = await handleActiveToggle(doctor.active);
            if (ok) setShowActiveModal(false);
          }}
          onCancel={() => setShowActiveModal(false)}
        />
      )}
    </div>
  );
}
