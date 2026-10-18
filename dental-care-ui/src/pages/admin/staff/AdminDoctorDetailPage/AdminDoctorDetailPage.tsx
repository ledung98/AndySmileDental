// Trang chi tiết bác sĩ — shell chứa hero card + 4 tab: Tổng quan, Lịch làm việc, Lịch hẹn, Hồ sơ
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useStaffDetail } from "../staff-shared/useStaffDetail";
import { useStaffActions } from "../staff-shared/useStaffActions";
import DoctorOverviewTab from "./DoctorOverviewTab";
import DoctorProfileTab from "./DoctorProfileTab";
import DoctorScheduleTab from "./DoctorScheduleTab";
import DoctorBookingTab from "./DoctorBookingTab";
import { useState } from "react";

const DEGREE_LABEL: Record<number, string> = {
  0: "Bác sĩ",
  1: "Chuyên khoa I",
  2: "Chuyên khoa II",
  3: "Thạc sĩ",
  4: "Tiến sĩ",
  5: "Giáo sư",
};

type TabKey = "overview" | "schedule" | "bookings" | "profile";

const TABS: { key: TabKey; label: string }[] = [
  { key: "overview", label: "Tổng quan" },
  { key: "schedule", label: "Lịch làm việc" },
  { key: "bookings", label: "Lịch hẹn" },
  { key: "profile", label: "Hồ sơ bác sĩ" },
];

export default function AdminDoctorDetailPage() {
  const { staffId } = useParams<{ staffId: string }>();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<TabKey>("overview");

  const { doctor, loading, refetch, setDoctor } = useStaffDetail(staffId);
  const actions = useStaffActions({ staffId, onSuccess: refetch, setDoctor });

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
              <div className="h-4 bg-neutral-100 rounded w-56" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!doctor) {
    return (
      <div className="text-center py-20 text-neutral-400 text-sm">
        Không tìm thấy thông tin bác sĩ
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Nút trở về */}
      <button
        className="btn btn-secondary flex items-center gap-1.5"
        onClick={() => navigate(-1)}
      >
        <ArrowLeft size={15} /> Trở về
      </button>

      {/* Hero card: avatar + tên + trạng thái */}
      <div className="card p-6">
        <div className="flex items-start gap-5">
          {doctor.avatarUrl ? (
            <img
              src={doctor.avatarUrl}
              alt="avatar"
              className="w-20 h-20 rounded-full object-cover shrink-0 border-2 border-neutral-100"
            />
          ) : (
            <div className="w-20 h-20 rounded-full bg-teal-50 border-2 border-teal-100 flex items-center justify-center text-teal-600 text-2xl font-semibold shrink-0">
              {doctor.fullName.charAt(0)}
            </div>
          )}

          <div className="flex-1 min-w-0 pt-1">
            <h1 className="text-xl font-medium text-neutral-800 leading-tight">
              {doctor.fullName}
            </h1>
            <p className="text-sm text-neutral-400 mt-0.5">
              {DEGREE_LABEL[doctor.degree ?? 0]} ·{" "}
              {doctor.departmentName ?? "Chưa phân khoa"}
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-3">
              <span
                className={`badge ${doctor.active ? "badge-success" : "bg-neutral-100 text-neutral-500"}`}
              >
                {doctor.active ? "Đang hoạt động" : "Vô hiệu hoá"}
              </span>
              <span
                className={`badge ${doctor.accountLocked ? "badge-danger" : "badge-success"}`}
              >
                {doctor.accountLocked ? "Tài khoản bị khoá" : "Tài khoản mở"}
              </span>
              {doctor.headOfDepartment && (
                <span className="badge badge-warning">Trưởng khoa</span>
              )}
            </div>
          </div>

          {/* Nút chỉnh sửa nhanh — dẫn sang tab Hồ sơ */}
          <button
            className="btn btn-secondary text-sm shrink-0 self-start"
            onClick={() => setActiveTab("profile")}
          >
            Chỉnh sửa
          </button>
        </div>
      </div>

      {/* Tab navigator */}
      <div className="flex border-b border-neutral-200 gap-1">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2.5 text-sm font-medium rounded-t-lg transition-colors ${
              activeTab === tab.key
                ? "text-teal-700 border-b-2 border-teal-600 bg-teal-50/50"
                : "text-neutral-500 hover:text-neutral-800"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Nội dung tab */}
      {activeTab === "overview" && staffId && (
        <DoctorOverviewTab
          staffId={staffId}
          onGoToBookings={() => setActiveTab("bookings")}
        />
      )}

      {activeTab === "schedule" && staffId && (
        <DoctorScheduleTab staffId={staffId} />
      )}

      {activeTab === "bookings" && staffId && (
        <DoctorBookingTab staffId={staffId} />
      )}

      {activeTab === "profile" && (
        <DoctorProfileTab
          doctor={doctor}
          submittingEdit={actions.submittingEdit}
          submittingLock={actions.submittingLock}
          submittingActive={actions.submittingActive}
          uploadingAvatar={actions.uploadingAvatar}
          handleUpdate={actions.handleUpdate}
          handleAvatarUpload={actions.handleAvatarUpload}
          handleLockToggle={actions.handleLockToggle}
          handleActiveToggle={actions.handleActiveToggle}
        />
      )}
    </div>
  );
}
