// Trang quản lý bác sĩ — danh sách, thêm, sửa, khoá tài khoản
import { useState } from "react";
import { useStaffList } from "./DoctorManagementPage/useStaffList";
import PageHeader from "../../../components/ui/PageHeader";
import Pagination from "../../../components/ui/Pagination";
import StaffFilterBar from "./DoctorManagementPage/StaffFilterBar";
import StaffTable from "./DoctorManagementPage/StaffTable";
import StaffCreateModal from "./doctor-detail/StaffCreateModal";
import DoctorEditModal from "./doctor-detail/DoctorEditModal";
import ReceptionistEditModal from "./doctor-detail/ReceptionistEditModal";

import type {
  StaffResponse,
  CreateStaffRequest,
  UpdateStaffRequest,
} from "../../../api/staffApi";

const EMPTY_CREATE_DOCTOR: CreateStaffRequest = {
  staffType: 1,
  fullName: "",
  phoneNumber: "",
  email: "",
  gender: 0,
  degree: 0,
  specialization: "",
  experienceYears: 0,
  hireDate: "",
};

const EMPTY_CREATE_RECEPTIONIST: CreateStaffRequest = {
  staffType: 2,
  fullName: "",
  phoneNumber: "",
  email: "",
  gender: 0,
  hireDate: "",
};

type ActiveTab = "doctor" | "receptionist";

export function StaffManagementBase({ initialTab }: { initialTab: ActiveTab }) {
  const isDoctor = initialTab === "doctor";
  const tabLabel = isDoctor ? "Bác sĩ" : "Lễ tân / Thu ngân";

  const {
    items,
    total,
    loading,
    departments,
    urlPage,
    urlSize,
    urlStatus,
    urlDept,
    localKeyword,
    setLocalKeyword,
    handlePageChange,
    handleSizeChange,
    handleFilterChange,
    handleCreate,
    handleUpdate,
    handleToggleActive,
    handleToggleLock,
    handleAvatarUpload,
  } = useStaffList(initialTab);

  // isInitialLoad: true khi đang loading lần đầu, chưa có item nào trong danh sách
  const isInitialLoad = loading && items.length === 0;

  const totalPages = Math.ceil(total / urlSize);

  // Modal states
  const [showCreate, setShowCreate] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [selected, setSelected] = useState<StaffResponse | null>(null);
  const [createForm, setCreateForm] = useState<CreateStaffRequest>(
    isDoctor ? EMPTY_CREATE_DOCTOR : EMPTY_CREATE_RECEPTIONIST,
  );
  const [editForm, setEditForm] = useState<UpdateStaffRequest | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Mở form chỉnh sửa — khởi tạo editForm từ dữ liệu nhân viên được chọn
  const openEdit = (doc: StaffResponse) => {
    setSelected(doc);
    setEditForm({
      fullName: doc.fullName,
      phoneNumber: doc.phoneNumber,
      email: doc.email ?? "",
      gender: doc.gender,
      degree: doc.degree ?? 0,
      departmentId: doc.departmentId ?? undefined,
      specialization: doc.specialization ?? "",
      experienceYears: doc.experienceYears ?? 0,
      hireDate: doc.hireDate ?? "",
      identityNumber: doc.identityNumber ?? "",
      bio: doc.bio ?? "",
    });
    setShowEdit(true);
  };

  const onSubmitCreate = async () => {
    if (!createForm.fullName.trim() || !createForm.phoneNumber.trim()) {
      const { toast } = await import("sonner");
      toast.error("Vui lòng nhập đầy đủ họ tên và số điện thoại");
      return;
    }
    setSubmitting(true);
    const ok = await handleCreate(createForm);
    setSubmitting(false);
    if (ok) {
      setShowCreate(false);
      setCreateForm(isDoctor ? EMPTY_CREATE_DOCTOR : EMPTY_CREATE_RECEPTIONIST);
    }
  };

  const onSubmitUpdate = async () => {
    if (!selected || !editForm) return;
    setSubmitting(true);
    const ok = await handleUpdate(selected.staffId, editForm);
    setSubmitting(false);
    if (ok) setShowEdit(false);
  };

  // Avatar upload trong modal edit — cập nhật selected để preview avatar mới ngay
  const onAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!selected) return;
    setUploadingAvatar(true);
    await handleAvatarUpload(e, selected.staffId, (updated) =>
      setSelected(updated),
    );
    setUploadingAvatar(false);
  };

  return (
    <div className="animate-fadeIn space-y-4">
      {/* Header */}
      <PageHeader
        breadcrumb={[
          { label: "Quản trị" },
          { label: isDoctor ? "Bác sĩ" : "Nhân viên" },
        ]}
        title={isDoctor ? "Quản lý Bác sĩ" : "Quản lý Nhân viên"}
        subtitle={
          isDoctor
            ? "Danh sách bác sĩ trong hệ thống"
            : "Danh sách lễ tân và thu ngân"
        }
        action={
          <button
            onClick={() => {
              setCreateForm(
                isDoctor ? EMPTY_CREATE_DOCTOR : EMPTY_CREATE_RECEPTIONIST,
              );
              setShowCreate(true);
            }}
            className="btn btn-primary whitespace-nowrap"
          >
            + Thêm {tabLabel.toLowerCase()} mới
          </button>
        }
      />

      {/* Filter bar */}
      <StaffFilterBar
        isDoctor={isDoctor}
        localKeyword={localKeyword}
        urlStatus={urlStatus}
        urlDept={urlDept}
        departments={departments}
        onKeywordChange={setLocalKeyword}
        onSearch={(v) => handleFilterChange("keyword", v)}
        onStatusChange={(v) => handleFilterChange("status", v)}
        onDeptChange={(v) => handleFilterChange("departmentId", v)}
      />

      {/* Bảng */}
      <StaffTable
        isDoctor={isDoctor}
        items={items}
        loading={loading}
        isInitialLoad={isInitialLoad}
        urlPage={urlPage}
        urlSize={urlSize}
        tabLabel={tabLabel}
        onEdit={openEdit}
        onToggleActive={handleToggleActive}
        onToggleLock={handleToggleLock}
      />

      {/* Pagination — truyền onPageSizeChange để hiện dropdown số dòng tích hợp */}
      <Pagination
        page={urlPage}
        totalPages={totalPages}
        totalElements={total}
        itemLabel={tabLabel.toLowerCase()}
        onPageChange={handlePageChange}
        pageSize={urlSize}
        onPageSizeChange={(size) => handleSizeChange(String(size))}
      />

      {/* Modal thêm mới */}
      {showCreate && (
        <StaffCreateModal
          isDoctor={isDoctor}
          form={createForm}
          departments={departments}
          submitting={submitting}
          onChange={setCreateForm}
          onSubmit={onSubmitCreate}
          onClose={() => setShowCreate(false)}
        />
      )}

      {/* Modal chỉnh sửa */}
      {showEdit &&
        selected &&
        editForm &&
        (isDoctor ? (
          <DoctorEditModal
            doctor={selected}
            form={editForm}
            departments={departments}
            uploadingAvatar={uploadingAvatar}
            submitting={submitting}
            onChange={setEditForm}
            onAvatarChange={onAvatarChange}
            onSubmit={onSubmitUpdate}
            onClose={() => setShowEdit(false)}
          />
        ) : (
          <ReceptionistEditModal
            staff={selected}
            form={editForm}
            uploadingAvatar={uploadingAvatar}
            submitting={submitting}
            onChange={setEditForm}
            onAvatarChange={onAvatarChange}
            onSubmit={onSubmitUpdate}
            onClose={() => setShowEdit(false)}
          />
        ))}
    </div>
  );
}

// Route /admin/doctors
export default function DoctorManagementPage() {
  return <StaffManagementBase initialTab="doctor" />;
}
