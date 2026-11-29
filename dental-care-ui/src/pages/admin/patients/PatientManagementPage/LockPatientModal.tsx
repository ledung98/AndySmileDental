// Modal xác nhận khoá hoặc mở khoá tài khoản bệnh nhân
import type { PatientResponse } from "../../../../api/patientApi";
import DialogA11y from "../../../../components/shared/DialogA11y";

interface LockPatientModalProps {
  target: PatientResponse;
  submitting: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export default function LockPatientModal({
  target,
  submitting,
  onConfirm,
  onClose,
}: LockPatientModalProps) {
  const isLocking = !target.accountLocked;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <DialogA11y onClose={onClose} />
      <div className="card p-0 w-full max-w-sm">
        <div className="flex items-center justify-between p-5 border-b border-neutral-200">
          <h2 className="text-base font-medium text-neutral-800">
            {isLocking ? "Khoá tài khoản" : "Mở khoá tài khoản"}
          </h2>
          <button
            onClick={onClose}
            disabled={submitting}
            className="btn btn-secondary btn-sm w-8 h-8 flex items-center justify-center"
          >
            ✕
          </button>
        </div>

        <div className="p-5">
          {isLocking && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-sm text-red-800 mb-4">
              Tài khoản bị khoá sẽ không thể đăng nhập hoặc đặt lịch cho đến khi được mở khoá.
            </div>
          )}
          <p className="text-sm text-neutral-600">
            {isLocking ? "Bạn xác nhận khoá tài khoản của " : "Bạn xác nhận mở khoá tài khoản của "}
            <span className="font-medium text-dental-900">{target.fullName}</span> không?
          </p>
        </div>

        <div className="flex justify-end gap-2 p-5 border-t border-neutral-200">
          <button
            className="btn btn-secondary btn-sm"
            onClick={onClose}
            disabled={submitting}
          >
            Huỷ
          </button>
          <button
            className={`btn btn-sm disabled:opacity-60 ${isLocking ? "btn-danger" : "btn-primary"}`}
            onClick={onConfirm}
            disabled={submitting}
          >
            {submitting ? "Đang xử lý..." : isLocking ? "Xác nhận khoá" : "Xác nhận mở khoá"}
          </button>
        </div>
      </div>
    </div>
  );
}
