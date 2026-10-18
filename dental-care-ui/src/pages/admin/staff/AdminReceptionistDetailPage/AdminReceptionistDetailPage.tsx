// Trang chi tiết lễ tân/thu ngân — Admin xem thông tin, chỉnh sửa, khoá/mở khoá tài khoản
import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Lock, Unlock, Pencil } from "lucide-react";
import { useStaffDetail } from "../staff-shared/useStaffDetail";
import { useStaffActions } from "../staff-shared/useStaffActions";
import ReceptionistEditModal from "../doctor-detail/ReceptionistEditModal";
import ConfirmModal from "../../../../components/shared/ConfirmModal";
import type { UpdateStaffRequest } from "../../../../api/staffApi";

const GENDER_LABEL: Record<number, string> = { 0: "Nam", 1: "Nữ", 2: "Khác" };

function formatDate(val: string | null | undefined): string {
  if (!val) return "—";
  const d = new Date(val);
  if (isNaN(d.getTime())) return val;
  return d.toLocaleDateString("vi-VN");
}

export default function AdminReceptionistDetailPage() {
  const { staffId } = useParams<{ staffId: string }>();
  const navigate = useNavigate();

  const { doctor: staff, loading, refetch, setDoctor: setStaff } = useStaffDetail(staffId);

  const {
    submittingEdit,
    submittingLock,
    submittingActive,
    uploadingAvatar,
    handleUpdate,
    handleAvatarUpload,
    handleLockToggle,
    handleActiveToggle,
  } = useStaffActions({ staffId, onSuccess: refetch, setDoctor: setStaff });

  const [showEdit, setShowEdit] = useState(false);
  const [showLockModal, setShowLockModal] = useState(false);
  const [showActiveModal, setShowActiveModal] = useState(false);
  const [editForm, setEditForm] = useState<UpdateStaffRequest | null>(null);

  const openEditModal = () => {
    if (!staff) return;
    setEditForm({
      fullName: staff.fullName,
      phoneNumber: staff.phoneNumber,
      email: staff.email ?? "",
      gender: staff.gender,
      hireDate: staff.hireDate ?? "",
      identityNumber: staff.identityNumber ?? "",
    });
    setShowEdit(true);
  };

  const onSubmitEdit = async () => {
    if (!editForm) return;
    const ok = await handleUpdate(editForm);
    if (ok) setShowEdit(false);
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 bg-neutral-100 rounded-xl w-52" />
        <div className="card p-6 space-y-4">
          <div className="flex gap-4 items-center">
            <div className="w-20 h-20 rounded-full bg-neutral-100 shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-6 bg-neutral-100 rounded w-48" />
              <div className="h-4 bg-neutral-100 rounded w-32" />
            </div>
          </div>
        </div>
        <div className="card p-5 space-y-3">
          {Array.from({ length: 5 }).map((_, j) => (
            <div key={j} className="h-4 bg-neutral-100 rounded w-full" />
          ))}
        </div>
      </div>
    );
  }

  if (!staff) {
    return (
      <div className="text-center py-20 text-neutral-400 text-sm">
        Không tìm thấy thông tin nhân viên
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-fadeIn">

      {/* Thanh hành động trên cùng */}
      <div className="flex items-center justify-between">
        <button className="btn btn-secondary flex items-center gap-1.5" onClick={() => navigate(-1)}>
          <ArrowLeft size={15} /> Trở về
        </button>
        <div className="flex items-center gap-2">
          <button className="btn btn-secondary flex items-center gap-1.5" onClick={openEditModal}>
            <Pencil size={14} /> Chỉnh sửa thông tin
          </button>
          <button
            className={`btn ${staff.active ? "btn-secondary" : "btn-primary"}`}
            onClick={() => setShowActiveModal(true)}
          >
            {staff.active ? "Vô hiệu hoá" : "Kích hoạt"}
          </button>
          {staff.accountId && (
            <button
              className={`btn ${staff.accountLocked ? "btn-primary" : "btn-danger"} flex items-center gap-1.5`}
              onClick={() => setShowLockModal(true)}
            >
              {staff.accountLocked
                ? <><Unlock size={14} /> Mở khoá</>
                : <><Lock size={14} /> Khoá TK</>}
            </button>
          )}
        </div>
      </div>

      {/* Hero card: avatar + tên + badges */}
      <div className="card p-6">
        <div className="flex items-start gap-5">
          {staff.avatarUrl ? (
            <img
              src={staff.avatarUrl}
              alt="avatar"
              className="w-20 h-20 rounded-full object-cover shrink-0 border-2 border-neutral-100"
            />
          ) : (
            <div className="w-20 h-20 rounded-full bg-teal-50 border-2 border-teal-100 flex items-center justify-center text-teal-600 text-2xl font-semibold shrink-0">
              {staff.fullName.charAt(0)}
            </div>
          )}
          <div className="flex-1 min-w-0 pt-1">
            <h1 className="text-xl font-medium text-neutral-800 leading-tight">
              {staff.fullName}
            </h1>
            <p className="text-sm text-neutral-400 mt-0.5">Lễ tân / Thu ngân</p>
            <div className="flex flex-wrap items-center gap-2 mt-3">
              <span className={`badge ${staff.active ? "badge-success" : "bg-neutral-100 text-neutral-500"}`}>
                {staff.active ? "Đang hoạt động" : "Vô hiệu hoá"}
              </span>
              <span className={`badge ${staff.accountLocked ? "badge-danger" : "badge-success"}`}>
                {staff.accountLocked ? "Tài khoản bị khoá" : "Tài khoản mở"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 2 card: thông tin cá nhân + thông tin tài khoản */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="card p-5 space-y-3">
          <h2 className="text-xs font-medium text-neutral-400 uppercase tracking-widest pb-1 border-b border-neutral-100">
            Thông tin cá nhân
          </h2>
          <dl className="space-y-2.5 text-sm">
            {([
              ["Họ tên", staff.fullName],
              ["Giới tính", GENDER_LABEL[staff.gender] ?? "—"],
              ["Số điện thoại", staff.phoneNumber],
              ["Email", staff.email ?? "—"],
              ["CCCD / CMND", staff.identityNumber ?? "—"],
              ["Ngày vào làm", formatDate(staff.hireDate)],
              ["Ngày tạo hồ sơ", formatDate(staff.createdAt)],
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
              <span className={`badge ${staff.active ? "badge-success" : "bg-neutral-100 text-neutral-500"}`}>
                {staff.active ? "Đang hoạt động" : "Vô hiệu hoá"}
              </span>
            </InfoRow>
            <InfoRow label="Trạng thái tài khoản">
              <span className={`badge ${staff.accountLocked ? "badge-danger" : "badge-success"}`}>
                {staff.accountLocked ? "Đang bị khoá" : "Đang mở"}
              </span>
            </InfoRow>
            <InfoRow label="Mã nhân viên">
              <span className="font-mono text-xs text-neutral-500">{staff.staffId}</span>
            </InfoRow>
          </dl>
        </div>
      </div>

      {/* Modal chỉnh sửa */}
      {showEdit && editForm && (
        <ReceptionistEditModal
          staff={staff}
          form={editForm}
          uploadingAvatar={uploadingAvatar}
          submitting={submittingEdit}
          onChange={setEditForm}
          onAvatarChange={handleAvatarUpload}
          onSubmit={onSubmitEdit}
          onClose={() => setShowEdit(false)}
        />
      )}

      {/* Modal khoá / mở khoá */}
      {showLockModal && (
        <ConfirmModal
          title={staff.accountLocked ? "Mở khoá tài khoản" : "Khoá tài khoản"}
          message={
            staff.accountLocked
              ? "Nhân viên sẽ có thể đăng nhập và sử dụng hệ thống trở lại."
              : "Nhân viên sẽ không thể đăng nhập sau khi bị khoá."
          }
          confirmLabel={staff.accountLocked ? "Xác nhận mở khoá" : "Xác nhận khoá"}
          confirmVariant={staff.accountLocked ? "primary" : "danger"}
          submitting={submittingLock}
          onConfirm={async () => {
            const ok = await handleLockToggle(staff.accountLocked);
            if (ok) setShowLockModal(false);
          }}
          onCancel={() => setShowLockModal(false)}
        />
      )}

      {/* Modal kích hoạt / vô hiệu hoá */}
      {showActiveModal && (
        <ConfirmModal
          title={staff.active ? "Vô hiệu hoá nhân viên" : "Kích hoạt nhân viên"}
          message={
            staff.active
              ? "Nhân viên sẽ không còn hoạt động trong hệ thống."
              : "Nhân viên sẽ được kích hoạt trở lại."
          }
          confirmLabel={staff.active ? "Xác nhận vô hiệu hoá" : "Xác nhận kích hoạt"}
          confirmVariant={staff.active ? "danger" : "primary"}
          submitting={submittingActive}
          onConfirm={async () => {
            const ok = await handleActiveToggle(staff.active);
            if (ok) setShowActiveModal(false);
          }}
          onCancel={() => setShowActiveModal(false)}
        />
      )}
    </div>
  );
}

function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3 items-center">
      <dt className="w-32 text-neutral-400 shrink-0 text-sm">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
