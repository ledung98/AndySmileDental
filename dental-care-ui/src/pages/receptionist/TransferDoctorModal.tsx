import { useEffect, useRef, useState } from "react";
import { ArrowRightLeft, X } from "lucide-react";
import { toast } from "sonner";
import { getWalkInAvailableSlots, type WalkInAvailableSlotResponse } from "../../api/receptionistApi";
import { transferDoctor } from "../../api/queueApi";
import { getErrorMessage } from "../../utils/errorUtils";
import { createIdempotencyKey } from "../../utils/idempotency";
import DialogA11y from "../../components/shared/DialogA11y";

interface TransferDoctorModalProps {
  bookingId: string;
  patientName: string;
  currentDoctorName: string | null;
  workDate: string;
  onClose: () => void;
  onSuccess: () => Promise<void>;
}

// Cho phép chuyển Booking CONFIRMED sang lịch bác sĩ khác với consent và idempotency.
export default function TransferDoctorModal({
  bookingId,
  patientName,
  currentDoctorName,
  workDate,
  onClose,
  onSuccess,
}: TransferDoctorModalProps) {
  const [slots, setSlots] = useState<WalkInAvailableSlotResponse[]>([]);
  const [targetScheduleId, setTargetScheduleId] = useState("");
  const [patientConsent, setPatientConsent] = useState(false);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const request = useRef<{ signature: string; key: string } | null>(null);

  useEffect(() => {
    const loadSlots = async () => {
      setLoading(true);
      try {
        const response = await getWalkInAvailableSlots({ workDate });
        setSlots(response.data.data.filter((slot) =>
          slot.confirmStatus === 2 && slot.doctorName !== currentDoctorName));
      } catch (error) {
        toast.error(getErrorMessage(error, "Không thể tải lịch bác sĩ đích"));
      } finally {
        setLoading(false);
      }
    };
    loadSlots();
  }, [currentDoctorName, workDate]);

  const handleSubmit = async () => {
    const normalizedReason = reason.trim();
    if (!targetScheduleId || !patientConsent || !normalizedReason) return;
    const signature = `${bookingId}|${targetScheduleId}|${patientConsent}|${normalizedReason}`;
    if (request.current?.signature !== signature) {
      request.current = { signature, key: createIdempotencyKey() };
    }
    setSubmitting(true);
    try {
      await transferDoctor(bookingId, targetScheduleId, patientConsent,
        normalizedReason, request.current.key);
      request.current = null;
      toast.success(`Đã chuyển ${patientName} sang bác sĩ mới.`);
      await onSuccess();
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error, "Không thể chuyển bác sĩ"));
      await onSuccess();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/40 p-4">
      <DialogA11y onClose={onClose} />
      <div className="w-full max-w-lg rounded-2xl border border-neutral-200 bg-surface-raised p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-medium text-neutral-900">
              <ArrowRightLeft size={17} /> Chuyển bác sĩ
            </h2>
            <p className="mt-1 text-sm text-neutral-500">{patientName}, lịch ngày {workDate}</p>
          </div>
          <button type="button" className="rounded-xl p-2 text-neutral-500 hover:bg-surface-subtle" disabled={submitting} onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <label className="form-label">Lịch bác sĩ đích</label>
            <select className="form-input" value={targetScheduleId} disabled={loading || submitting} onChange={(event) => setTargetScheduleId(event.target.value)}>
              <option value="">{loading ? "Đang tải lịch..." : "Chọn bác sĩ và khung giờ"}</option>
              {slots.map((slot) => (
                <option key={slot.doctorScheduleId} value={slot.doctorScheduleId}>
                  {slot.doctorName}, {slot.startTime.slice(0, 5)}-{slot.endTime?.slice(0, 5) ?? ''}, còn {slot.remainingSlots} chỗ
                </option>
              ))}
            </select>
            {!loading && slots.length === 0 && <p className="mt-1 text-xs text-red-600">Không có lịch bác sĩ khác đã duyệt và còn chỗ.</p>}
          </div>
          <label className="flex items-start gap-2 text-sm text-neutral-700">
            <input type="checkbox" className="mt-0.5" checked={patientConsent} disabled={submitting} onChange={(event) => setPatientConsent(event.target.checked)} />
            Bệnh nhân đã đồng ý chuyển sang bác sĩ khác
          </label>
          <div>
            <label className="form-label">Lý do chuyển bác sĩ</label>
            <textarea className="form-input" rows={3} maxLength={500} value={reason} disabled={submitting} onChange={(event) => setReason(event.target.value)} />
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn btn-secondary" disabled={submitting} onClick={onClose}>Hủy</button>
          <button type="button" className="btn btn-primary" disabled={submitting || !targetScheduleId || !patientConsent || !reason.trim()} onClick={handleSubmit}>
            {submitting ? "Đang chuyển..." : "Xác nhận chuyển"}
          </button>
        </div>
      </div>
    </div>
  );
}
