// Orchestrator PatientProfilesPage — chỉ lo layout và render, không chứa logic API
// Logic nghiệp vụ nằm trong usePatientProfiles, modal nằm trong ProfileModal

import { loadBookingDraft } from "../BookingFlowPage/bookingFlowDraft";
import { useNavigate } from "react-router-dom";
import { ArrowLeftCircle, UserPlus, Pencil } from "lucide-react";
import { usePatientProfiles } from "./usePatientProfiles";
import ProfileModal from "./ProfileModal";
import {
  GENDER_LABELS,
  RELATIONSHIP_LABELS,
  PLAN_TYPE_LABEL,
  PLAN_STATUS_LABEL,
  BOOKING_STATUS_LABEL,
  formatDate,
  getInitials,
} from "./patientProfilesConstants";
import { formatDoctorName } from "../../../utils/formatUtils";

// Map trạng thái booking sang class màu chấm — dùng token thay hex
function getStatusDotClass(status: number): string {
  switch (status) {
    case 4: return "bg-accent-500";
    case 3: return "bg-dental-500";
    case 1:
    case 2: return "bg-dental-500";
    case 0:
    case 7: return "bg-yellow-500";
    default: return "bg-red-500";
  }
}

function Skeleton({ className }: { className?: string }) {
  return (
    <div className={`animate-pulse rounded-xl bg-neutral-100 ${className ?? ""}`} />
  );
}

export default function PatientProfilesPage() {
  const navigate = useNavigate();
  // Chỉ hiện "quay lại đặt lịch" khi bệnh nhân rẽ sang đây từ bước xác nhận và bản nháp còn hạn
  const bookingDraft = loadBookingDraft();
  const hasBookingDraft = !!bookingDraft && bookingDraft.step === 3;

  const {
    profiles,
    bookings,
    loading,
    selfProfile,
    activePlans,
    showModal,
    editingId,
    form,
    submitting,
    openCreate,
    openEdit,
    closeModal,
    setFormField,
    handleSubmit,
    handleDelete,
    handleRestore,
  } = usePatientProfiles();

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-3">
        <Skeleton className="h-36 w-full" />
        <Skeleton className="h-20 w-full" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-[300px_1fr] gap-3">
          <div className="space-y-3">
            <Skeleton className="h-52" />
            <Skeleton className="h-52" />
          </div>
          <div className="space-y-3">
            <Skeleton className="h-40" />
            <Skeleton className="h-56" />
          </div>
        </div>
      </div>
    );
  }

  const activeProfiles = profiles.filter((p) => !p.deleted);

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-3">

      {/* Banner quay lại đặt lịch — dùng Info Banner pattern, bỏ hardcode hex */}
      {hasBookingDraft && (
        <div className="rounded-2xl bg-dental-50 border border-dental-100 px-5 py-4 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-dental-100 flex items-center justify-center shrink-0">
              <ArrowLeftCircle size={16} className="text-dental-600" />
            </div>
            <div>
              <p className="text-sm font-medium text-dental-800">Bạn có lịch hẹn đang chờ xác nhận</p>
              <p className="text-xs text-dental-600/70">Tạo hồ sơ xong thì quay lại hoàn tất đặt lịch.</p>
            </div>
          </div>
          <button className="btn btn-primary text-sm shrink-0" onClick={() => navigate("/booking")}>
            Quay lại đặt lịch
          </button>
        </div>
      )}

      {/* Cover + Avatar + Header — gradient dùng from-to Tailwind, avatar dùng dental token */}
      <div className="rounded-2xl overflow-hidden border border-neutral-200">
        <div className="h-36 bg-gradient-to-br from-dental-500 to-dental-700" />
        <div className="bg-white px-5 pb-4 relative">
          <div className="absolute -top-9 left-5">
            <div className="w-18 h-18 rounded-full flex items-center justify-center text-xl font-medium bg-dental-50 text-dental-700 border-[3px] border-white">
              {selfProfile ? getInitials(selfProfile.fullName) : "?"}
            </div>
          </div>

          <div className="pt-12 flex items-start justify-between gap-3 flex-wrap">
            <div>
              <div className="text-lg font-medium text-neutral-800">
                {selfProfile?.fullName ?? "Bệnh nhân"}
              </div>
              <div className="text-xs text-neutral-500 mt-0.5">
                Mã: {selfProfile?.patientCode ?? "—"}
                {selfProfile?.dateOfBirth
                  ? ` · ${formatDate(String(selfProfile.dateOfBirth))}`
                  : ""}
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {selfProfile?.bloodType && (
                  <span className="badge badge-warning">Nhóm máu {selfProfile.bloodType}</span>
                )}
                {activeProfiles.length > 1 && (
                  <span className="badge badge-neutral">{activeProfiles.length} hồ sơ liên kết</span>
                )}
                {selfProfile?.allergyNote && (
                  <span className="badge badge-danger">Có dị ứng</span>
                )}
              </div>
            </div>

            {selfProfile && (
              <button
                className="btn btn-accent shrink-0 text-xs"
                onClick={() => openEdit(selfProfile)}
              >
                <Pencil size={15} />
                Sửa hồ sơ cá nhân
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 3 stat card — responsive mobile, bỏ var(--surface-1) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {[
          {
            num: bookings.filter((b) => b.bookingStatus === 4).length,
            label: "Lần khám hoàn thành",
          },
          { num: activePlans.length, label: "Kế hoạch đang theo" },
          {
            num: bookings.filter(
              (b) => b.bookingStatus === 1 || b.bookingStatus === 2,
            ).length,
            label: "Lịch sắp tới",
          },
        ].map(({ num, label }) => (
          <div
            key={label}
            className="rounded-xl p-3 text-center bg-neutral-50 border border-neutral-100"
          >
            <div className="text-2xl font-medium text-neutral-800">{num}</div>
            <div className="text-xs text-neutral-500 mt-0.5">{label}</div>
          </div>
        ))}
      </div>

      {/* Empty state — đúng pattern border-dashed + icon bg-dental-50 */}
      {activeProfiles.length === 0 && (
        <div className="rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 flex flex-col items-center justify-center py-12 gap-4 text-center">
          <div className="w-16 h-16 rounded-full flex items-center justify-center text-3xl bg-dental-50">
            🦷
          </div>
          <div>
            <p className="text-sm font-medium text-neutral-800 mb-1">Bạn chưa có hồ sơ cá nhân</p>
            <p className="text-xs text-neutral-500">
              Tạo hồ sơ để đặt lịch khám và theo dõi lịch sử điều trị
            </p>
          </div>
          <button className="btn btn-primary" onClick={openCreate}>
            <UserPlus size={15} />
            Tạo hồ sơ cá nhân
          </button>
        </div>
      )}

      {/* Layout 2 cột chính */}
      {activeProfiles.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-[300px_1fr] gap-4">

          {/* Cột trái */}
          <div className="space-y-3">

            {/* Thông tin sức khoẻ */}
            {selfProfile && (
              <div className="card">
                <div className="text-sm font-medium text-neutral-700 mb-3">Thông tin sức khoẻ</div>
                <div className="grid grid-cols-2 gap-2 mb-3">
                  <div className="rounded-xl p-2 bg-neutral-50 border border-neutral-100">
                    <div className="text-xs text-neutral-500">Nhóm máu</div>
                    <div className="text-sm font-medium text-neutral-800 mt-0.5">
                      {selfProfile.bloodType ?? "—"}
                    </div>
                  </div>
                  <div className="rounded-xl p-2 bg-neutral-50 border border-neutral-100">
                    <div className="text-xs text-neutral-500">Giới tính</div>
                    <div className="text-sm font-medium text-neutral-800 mt-0.5">
                      {GENDER_LABELS[selfProfile.gender] ?? "—"}
                    </div>
                  </div>
                </div>

                {/* Allergy block — dùng red token thay hex */}
                {selfProfile.allergyNote && (
                  <div className="rounded-xl p-3 mb-2 bg-red-50 border border-red-100">
                    <div className="text-xs font-medium text-red-700">Dị ứng</div>
                    <div className="text-xs mt-0.5 text-red-600 leading-relaxed">
                      {selfProfile.allergyNote}
                    </div>
                  </div>
                )}

                {selfProfile.medicalHistory && (
                  <div className="rounded-xl p-3 bg-neutral-50 border border-neutral-100">
                    <div className="text-xs text-neutral-500">Tiền sử bệnh</div>
                    <div className="text-xs text-neutral-600 mt-0.5 leading-relaxed">
                      {selfProfile.medicalHistory}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Hồ sơ liên kết */}
            <div className="card">
              <div className="text-sm font-medium text-neutral-700 mb-3">Hồ sơ liên kết</div>

              {activeProfiles.map((p) => (
                <div
                  key={p.patientProfileId}
                  className="flex items-center justify-between py-2 border-b border-neutral-100 last:border-0 gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium shrink-0 bg-dental-50 text-dental-700">
                      {getInitials(p.fullName)}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-neutral-800 truncate">
                        {p.fullName}
                        {p.defaultProfile && (
                          <span className="badge badge-success ml-1">Mặc định</span>
                        )}
                      </div>
                      <div className="text-xs text-neutral-500">
                        {RELATIONSHIP_LABELS[p.relationshipType] ?? "Khác"}
                      </div>
                    </div>
                  </div>
                  {/* Nút Sửa — dùng text-dental-600 thay hardcode hex */}
                  <button
                    className="shrink-0 text-xs font-medium text-dental-600 hover:underline bg-transparent border-0 cursor-pointer"
                    onClick={() => openEdit(p)}
                  >
                    Sửa
                  </button>
                </div>
              ))}

              {/* Hồ sơ đã xoá mềm */}
              {profiles
                .filter((p) => p.deleted)
                .map((p) => (
                  <div
                    key={p.patientProfileId}
                    className="flex items-center justify-between py-2 border-b border-neutral-100 last:border-0 opacity-50"
                  >
                    <div className="text-xs text-neutral-500 line-through truncate">
                      {p.fullName}
                    </div>
                    <button
                      className="text-xs font-medium text-dental-600 hover:underline bg-transparent border-0 cursor-pointer shrink-0"
                      onClick={() => handleRestore(p.patientProfileId)}
                    >
                      Khôi phục
                    </button>
                  </div>
                ))}

              <button className="btn btn-primary w-full mt-3 text-sm" onClick={openCreate}>
                <UserPlus size={15} />
                Thêm hồ sơ liên kết
              </button>
            </div>
          </div>

          {/* Cột phải */}
          <div className="space-y-3">

            {/* Lịch sử khám gần nhất */}
            <div className="card">
              <div className="flex items-center justify-between mb-3">
                <div className="text-sm font-medium text-neutral-700">Lịch sử khám gần nhất</div>
                <button
                  className="text-xs text-dental-600 hover:underline bg-transparent border-0 cursor-pointer"
                  onClick={() => navigate("/patient/medical-history")}
                >
                  Xem tất cả
                </button>
              </div>

              {bookings.length === 0 ? (
                <div className="text-xs text-neutral-400 py-4 text-center">
                  Chưa có lịch khám nào.
                </div>
              ) : (
                bookings.map((b) => {
                  const st = BOOKING_STATUS_LABEL[b.bookingStatus] ?? {
                    label: String(b.bookingStatus),
                    cls: "badge",
                  };
                  const isDone = b.bookingStatus === 4;
                  return (
                    <button
                      key={b.bookingId}
                      onClick={() =>
                        isDone
                          ? navigate(`/patient/medical-history/${b.bookingId}`)
                          : undefined
                      }
                      disabled={!isDone}
                      title={!isDone ? "Phiếu khám chỉ có sau khi hoàn thành khám" : "Xem phiếu khám"}
                      className={[
                        "w-full text-left flex items-center justify-between py-2.5 px-2 rounded-xl border-b border-neutral-100 last:border-0 transition-colors bg-transparent",
                        isDone ? "hover:bg-neutral-50 cursor-pointer" : "cursor-default opacity-70",
                      ].join(" ")}
                    >
                      <div className="flex items-center gap-3">
                        {/* Dot màu theo class thay hex */}
                        <div className={`w-2 h-2 rounded-full shrink-0 ${getStatusDotClass(b.bookingStatus)}`} />
                        <div>
                          <div className="text-sm font-medium text-neutral-800">{b.serviceName}</div>
                          <div className="text-xs text-neutral-500">
                            {formatDate(b.workDate)} · {b.startTime?.slice(0, 5)} · {b.doctorName ?? "—"}
                          </div>
                        </div>
                      </div>
                      <span className={`${st.cls} shrink-0 ml-2`}>{st.label}</span>
                    </button>
                  );
                })
              )}

              {bookings.length > 0 && (
                <button
                  className="w-full text-center text-xs py-2.5 mt-1 rounded-xl border border-neutral-200 text-neutral-500 hover:bg-neutral-50 transition-colors bg-transparent cursor-pointer"
                  onClick={() => navigate("/patient/medical-history")}
                >
                  Xem toàn bộ lịch sử khám
                </button>
              )}
            </div>

            {/* Kế hoạch điều trị đang theo */}
            {activePlans.length > 0 && (
              <div className="card">
                <div className="flex items-center justify-between mb-3">
                  <div className="text-sm font-medium text-neutral-700">
                    Kế hoạch điều trị đang theo
                  </div>
                  <button
                    className="text-xs text-dental-600 hover:underline bg-transparent border-0 cursor-pointer"
                    onClick={() => navigate("/patient/treatment-plans")}
                  >
                    Xem tất cả
                  </button>
                </div>

                {activePlans.map((plan) => {
                  const pct =
                    plan.totalAmount > 0
                      ? Math.round((plan.amountPaid / plan.totalAmount) * 100)
                      : 0;
                  const st = PLAN_STATUS_LABEL[plan.status] ?? { label: "", cls: "badge" };
                  return (
                    <button
                      key={plan.treatmentPlanId}
                      onClick={() =>
                        navigate(`/patient/treatment-plans/${plan.treatmentPlanId}`)
                      }
                      className="w-full text-left py-3 px-2 border-b border-neutral-100 last:border-0 hover:bg-neutral-50 rounded-xl transition-colors bg-transparent cursor-pointer"
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <div>
                          <div className="text-sm font-medium text-neutral-800">{plan.planTitle}</div>
                          <div className="text-xs text-neutral-500">
                            {PLAN_TYPE_LABEL[plan.planType]} · {formatDoctorName(plan.doctorName)}
                          </div>
                        </div>
                        <span className={`${st.cls} shrink-0 ml-2`}>{st.label}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {/* Progress bar — bg-green-500 thay hex hardcode */}
                        <div className="flex-1 rounded-full h-1.5 overflow-hidden bg-neutral-100">
                          <div
                            className="h-full rounded-full bg-green-500 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-xs text-neutral-500 shrink-0">
                          {pct}% đã thanh toán
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal tạo/sửa hồ sơ */}
      <ProfileModal
        show={showModal}
        editingId={editingId}
        form={form}
        submitting={submitting}
        profiles={profiles}
        onClose={closeModal}
        onFieldChange={setFormField}
        onSubmit={handleSubmit}
        onDelete={handleDelete}
      />
    </div>
  );
}
