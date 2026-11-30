// Shell trang chi tiết bệnh nhân (Admin/Lễ tân) — điều phối 4 tab và modal khoá/mở khoá
// basePath tự suy từ pathname để navigate đúng route theo role
import { useState, useCallback } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import {
  getPatientDetail,
  getPatientDetailReceptionist,
  lockPatient,
  unlockPatient,
  lockPatientReceptionist,
  unlockPatientReceptionist,
} from "../../../../api/patientApi";
import type { PatientDetailResponse } from "../../../../api/patientApi";
import { getErrorMessage } from "../../../../utils/errorUtils";
import OverviewTab from "./OverviewTab";
import AppointmentsTab from "./AppointmentsTab";
import MedicalHistoryTab from "./MedicalHistoryTab";
import ProfileTab from "./ProfileTab";
import PageLoadingSkeleton from "../../../../components/ui/PageLoadingSkeleton";
import DialogA11y from "../../../../components/shared/DialogA11y";
import useAutoLoad from "../../../../hooks/useAutoLoad";

type TabKey = "overview" | "appointments" | "history" | "profile";

const TABS: { key: TabKey; label: string }[] = [
  { key: "overview", label: "Tổng quan" },
  { key: "appointments", label: "Lịch hẹn" },
  { key: "history", label: "Lịch sử khám" },
  { key: "profile", label: "Thông tin" },
];

export default function AdminPatientDetailPage() {
  const { patientId } = useParams<{ patientId: string }>();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  // Xác định basePath theo role: /admin hoặc /receptionist
  const basePath = pathname.startsWith("/receptionist") ? "/receptionist" : "/admin";

  const [patient, setPatient] = useState<PatientDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabKey>("overview");
  const [showLockModal, setShowLockModal] = useState(false);
  const [submittingLock, setSubmittingLock] = useState(false);

  const fetchDetail = useCallback(async () => {
    if (!patientId) return;
    setLoading(true);
    try {
      const apiFn = basePath === "/receptionist" ? getPatientDetailReceptionist : getPatientDetail;
      const res = await apiFn(patientId);
      setPatient(res.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể tải thông tin bệnh nhân"));
    } finally {
      setLoading(false);
    }
  }, [patientId, basePath]);

  useAutoLoad(fetchDetail);

  const handleLockToggle = async () => {
    if (!patient || !patientId) return;
    setSubmittingLock(true);
    const lockFn = basePath === "/receptionist" ? lockPatientReceptionist : lockPatient;
    const unlockFn = basePath === "/receptionist" ? unlockPatientReceptionist : unlockPatient;
    try {
      if (patient.accountLocked) {
        await unlockFn(patientId);
        toast.success("Đã mở khoá tài khoản bệnh nhân");
      } else {
        await lockFn(patientId);
        toast.success("Đã khoá tài khoản bệnh nhân");
      }
      setShowLockModal(false);
      fetchDetail();
    } catch (err) {
      toast.error(getErrorMessage(err, "Thao tác thất bại"));
    } finally {
      setSubmittingLock(false);
    }
  };

  if (loading) return <PageLoadingSkeleton />;

  if (!patient) {
    return (
      <div className="text-center py-20 text-neutral-400 text-sm">
        Không tìm thấy thông tin bệnh nhân
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-fadeIn">
      <div className="flex items-center gap-3">
        <button className="btn btn-secondary btn-sm" onClick={() => navigate(-1)}>
          <ArrowLeft size={16} /> Trở về
        </button>
      </div>

      <div className="space-y-1">
        <h1 className="text-2xl font-medium text-neutral-800">{patient.fullName}</h1>
        <p className="text-sm text-neutral-400">Mã bệnh nhân: {patient.patientCode}</p>
        {patient.phoneNumber && (
          <p className="text-sm text-neutral-400">SĐT: {patient.phoneNumber}</p>
        )}
        <div className="flex items-center gap-2 mt-1">
          <span className={`badge ${patient.accountId ? (patient.accountLocked ? "badge-danger" : "badge-success") : ""}`}>
            {patient.accountId
              ? patient.accountLocked ? "Bị khoá" : "Đang hoạt động"
              : "Chưa có tài khoản"}
          </span>
        </div>
      </div>

      {patient.accountLocked && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
          <ShieldAlert size={16} />
          Tài khoản đang bị khoá. Bệnh nhân không thể đăng nhập hoặc đặt lịch.
        </div>
      )}

      <div className="border-b border-neutral-200">
        <nav className="flex gap-1">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-4 py-2.5 text-sm font-medium transition-colors ${
                activeTab === tab.key
                  ? "border-b-2 border-dental-600 text-dental-700"
                  : "text-neutral-500 hover:text-neutral-700"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {activeTab === "overview" && (
        <OverviewTab patient={patient} patientId={patientId!} navigate={navigate} basePath={basePath} />
      )}
      {activeTab === "appointments" && (
        <AppointmentsTab patientId={patientId!} navigate={navigate} basePath={basePath} />
      )}
      {activeTab === "history" && (
        <MedicalHistoryTab patientId={patientId!} navigate={navigate} basePath={basePath} />
      )}
      {activeTab === "profile" && (
        <ProfileTab patient={patient} onLockClick={() => setShowLockModal(true)} />
      )}

      {showLockModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <DialogA11y onClose={() => setShowLockModal(false)} />
          <div className="card w-full max-w-sm p-6 space-y-4">
            <h2 className="text-lg font-medium text-neutral-800">
              {patient.accountLocked ? "Mở khoá tài khoản" : "Khoá tài khoản"}
            </h2>
            <p className="text-sm text-neutral-600">
              {patient.accountLocked
                ? "Sau khi mở khoá, bệnh nhân có thể đăng nhập và đặt lịch trở lại bình thường."
                : "Bệnh nhân sẽ không thể đăng nhập hoặc đặt lịch mới sau khi bị khoá."}
            </p>
            <div className="flex justify-end gap-2">
              <button
                className="btn btn-secondary"
                onClick={() => setShowLockModal(false)}
                disabled={submittingLock}
              >
                Huỷ
              </button>
              <button
                className={`btn ${patient.accountLocked ? "btn-primary" : "btn-danger"}`}
                onClick={handleLockToggle}
                disabled={submittingLock}
              >
                {submittingLock
                  ? "Đang xử lý..."
                  : patient.accountLocked ? "Xác nhận mở khoá" : "Xác nhận khoá"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
