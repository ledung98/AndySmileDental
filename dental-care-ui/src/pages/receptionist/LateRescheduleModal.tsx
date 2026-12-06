import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRightLeft, X } from "lucide-react";
import { toast } from "sonner";
import {
  getRescheduleBoard,
  lateReschedule,
  type RescheduleBoardResponse,
  type RescheduleBoardSlot,
  type LateRescheduleRequest,
} from "../../api/receptionistApi";
import DialogA11y from "../../components/shared/DialogA11y";
import { getErrorMessage } from "../../utils/errorUtils";
import { createIdempotencyKey } from "../../utils/idempotency";
import { formatDoctorName } from "../../utils/formatUtils";

interface LateRescheduleModalProps {
  bookingId: string;
  onClose: () => void;
  onSuccess: () => Promise<void>;
  onStale: () => Promise<void>;
}

const time = (value: string) => value.slice(0, 5);
const stateLabel: Record<RescheduleBoardSlot["state"], string> = {
  PAST: "Đã qua",
  ONGOING: "Đang diễn ra",
  LOCKED: "Đã khóa",
  FULL: "Đầy",
  AVAILABLE: "Còn chỗ",
};

// Hiển thị lựa chọn và yêu cầu xác nhận theo đúng trạng thái do board trả về.
export default function LateRescheduleModal({ bookingId, onClose, onSuccess, onStale }: LateRescheduleModalProps) {
  const [board, setBoard] = useState<RescheduleBoardResponse | null>(null);
  const [target, setTarget] = useState<{ id: string; extraSlot: boolean } | null>(null);
  const [patientConsent, setPatientConsent] = useState(false);
  const [doctorAgreed, setDoctorAgreed] = useState(false);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const request = useRef<{ signature: string; key: string } | null>(null);
  const staleCallbacks = useRef({ onClose, onStale });
  useEffect(() => { staleCallbacks.current = { onClose, onStale }; }, [onClose, onStale]);

  // Nạp lại board sau xung đột và bỏ lựa chọn không còn hợp lệ.
  const loadBoard = useCallback(async () => {
    try {
      const response = await getRescheduleBoard(bookingId);
      const next = response.data.data;
      setBoard(next);
      setTarget(current => {
        if (!current) return null;
        const slots = [...next.currentDoctorSlots, ...next.otherDoctors.flatMap(doctor => doctor.slots)];
        const slot = slots.find(item => item.doctorScheduleId === current.id);
        return slot && (current.extraSlot ? slot.extendable : slot.selectable) ? current : null;
      });
      return true;
    } catch (error) {
      const status = (error as { response?: { status?: number } })?.response?.status;
      if (status === 400) {
        toast.warning("Lịch này vừa được xử lý ở nơi khác");
        staleCallbacks.current.onClose();
        await staleCallbacks.current.onStale();
      } else {
        setErrorMessage(getErrorMessage(error, "Không thể tải lịch dời khám"));
      }
      return false;
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    // Kết quả bất đồng bộ mới cập nhật state sau khi hộp thoại được mở.
    void getRescheduleBoard(bookingId)
      .then(response => { setBoard(response.data.data); })
      .catch(async error => {
        const status = (error as { response?: { status?: number } })?.response?.status;
        if (status === 400) {
          toast.warning("Lịch này vừa được xử lý ở nơi khác");
          staleCallbacks.current.onClose();
          await staleCallbacks.current.onStale();
        } else {
          setErrorMessage(getErrorMessage(error, "Không thể tải lịch dời khám"));
        }
      })
      .finally(() => setLoading(false));
  }, [bookingId]);

  const allSlots = board ? [...board.currentDoctorSlots, ...board.otherDoctors.flatMap(doctor => doctor.slots)] : [];
  const selected = allSlots.find(slot => slot.doctorScheduleId === target?.id) ?? null;
  const changingDoctor = !!selected && selected.doctorStaffId !== board?.booking.doctorStaffId;
  const canSubmit = !!selected && !loading && !submitting &&
    (target?.extraSlot ? !!selected.extendable && doctorAgreed : selected.selectable && (!changingDoctor || patientConsent));

  // Đổi lựa chọn thì các xác nhận cũ không tự áp dụng sang khung mới.
  const choose = (slot: RescheduleBoardSlot, extraSlot: boolean) => {
    setTarget({ id: slot.doctorScheduleId, extraSlot });
    setPatientConsent(false);
    setDoctorAgreed(false);
    setErrorMessage("");
  };

  // Key được giữ nguyên cho cùng payload, kể cả khi request trước mất kết nối.
  const handleSubmit = async () => {
    if (!selected || !target || !canSubmit) return;
    const body: LateRescheduleRequest = {
      targetScheduleId: selected.doctorScheduleId,
      patientConsent: changingDoctor && patientConsent,
      reason: reason.trim(),
      extraSlot: target.extraSlot,
      doctorAgreed: target.extraSlot && doctorAgreed,
    };
    const signature = JSON.stringify([bookingId, body]);
    if (request.current?.signature !== signature) request.current = { signature, key: createIdempotencyKey() };
    setSubmitting(true);
    setErrorMessage("");
    try {
      await lateReschedule(bookingId, body, request.current.key);
      request.current = null;
      toast.success("Đã dời lịch và xác nhận bệnh nhân đến khám.");
      onClose();
      await onSuccess();
    } catch (error) {
      const status = (error as { response?: { status?: number } })?.response?.status;
      const message = getErrorMessage(error, "Không thể dời lịch, vui lòng thử lại");
      if (status === 400 || status === 409) {
        setLoading(true);
        const stillValid = await loadBoard();
        if (stillValid) setErrorMessage(message);
      } else {
        setErrorMessage(message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/40 p-4">
      <DialogA11y onClose={onClose} />
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-line bg-surface-raised p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-medium text-ink"><ArrowRightLeft size={18} /> Dời lịch cho bệnh nhân trễ</h2>
            {board && <p className="mt-1 text-sm text-muted">
              {board.booking.patientName} · {time(board.booking.startTime)} · Trễ {board.booking.lateMinutes} phút · {board.booking.serviceName} · {formatDoctorName(board.booking.doctorName)}
            </p>}
          </div>
          <button type="button" aria-label="Đóng" className="rounded-xl p-2 text-muted hover:bg-surface-subtle" disabled={submitting} onClick={onClose}><X size={18} /></button>
        </div>

        {loading && <p className="mt-5 text-sm text-muted">Đang tải lịch hôm nay...</p>}
        {errorMessage && <p role="alert" className="mt-4 rounded-xl border border-danger/25 bg-danger-soft p-3 text-sm text-danger">{errorMessage}</p>}
        {!loading && !board && <button type="button" className="btn btn-secondary mt-3" onClick={() => { setLoading(true); void loadBoard(); }}>Tải lại lịch</button>}
        {board && <div className="mt-5 space-y-5">
          <section className="rounded-2xl border border-brand/25 bg-brand-soft p-4">
            <h3 className="font-medium text-ink">Gợi ý khung trống gần nhất</h3>
            {board.suggestion ? <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm text-ink">
              <span>{time(board.suggestion.startTime)}, {formatDoctorName(board.suggestion.doctorName)}, còn {board.suggestion.maxSlots - board.suggestion.booked} chỗ</span>
              <button type="button" className="btn btn-primary" disabled={submitting || loading} onClick={() => choose(board.suggestion!, false)}>Chuyển sang {time(board.suggestion.startTime)}</button>
            </div> : <p className="mt-2 text-sm text-ink">Hôm nay không còn khung trống cùng dịch vụ. Vui lòng hướng dẫn bệnh nhân đặt lại ngày khác trên ứng dụng.</p>}
          </section>

          <section>
            <h3 className="mb-2 font-medium text-ink">Lịch hôm nay của bác sĩ này</h3>
            <div className="space-y-2">
              {board.currentDoctorSlots.map(slot => <div key={slot.doctorScheduleId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3 text-sm">
                <span className="text-ink">{time(slot.startTime)}–{time(slot.endTime)} · {slot.serviceName} · {slot.booked}/{slot.maxSlots} chỗ · <span className="font-medium">{stateLabel[slot.state]}</span></span>
                <span className="flex gap-2">
                  {slot.selectable && <button type="button" className="btn btn-secondary btn-sm" disabled={submitting || loading} onClick={() => choose(slot, false)}>Chọn khung</button>}
                  {slot.extendable && <button type="button" className="btn btn-success-soft btn-sm" disabled={submitting || loading} onClick={() => choose(slot, true)}>Thêm chỗ</button>}
                </span>
              </div>)}
              {board.currentDoctorSlots.length === 0 && <p className="text-sm text-muted">Bác sĩ chưa có khung nào hôm nay.</p>}
            </div>
          </section>

          <details className="rounded-xl border border-line p-3">
            <summary className="cursor-pointer font-medium text-ink">Bác sĩ khác cùng dịch vụ</summary>
            <div className="mt-3 space-y-3">
              {board.otherDoctors.map(doctor => <div key={doctor.doctorStaffId} className="text-sm text-ink">
                <p className="font-medium">{formatDoctorName(doctor.doctorName)}</p>
                <div className="mt-1 flex flex-wrap gap-2">{doctor.slots.map(slot => <button key={slot.doctorScheduleId} type="button" className="btn btn-secondary btn-sm" disabled={submitting || loading || !slot.selectable} onClick={() => choose(slot, false)}>{time(slot.startTime)} · còn {slot.maxSlots - slot.booked} chỗ</button>)}</div>
              </div>)}
              {board.otherDoctors.length === 0 && <p className="text-sm text-muted">Không có bác sĩ khác còn khung phù hợp.</p>}
            </div>
          </details>

          {selected && <div className="space-y-3 rounded-xl border border-line p-3 text-sm text-ink">
            <p className="font-medium">Đã chọn: {time(selected.startTime)}–{time(selected.endTime)}, {formatDoctorName(selected.doctorName)}{target?.extraSlot ? " (thêm chỗ)" : ""}</p>
            {changingDoctor && <label className="flex items-center gap-2"><input type="checkbox" checked={patientConsent} disabled={submitting} onChange={event => setPatientConsent(event.target.checked)} /> Bệnh nhân đồng ý đổi bác sĩ</label>}
            {target?.extraSlot && <label className="flex items-center gap-2"><input type="checkbox" checked={doctorAgreed} disabled={submitting} onChange={event => setDoctorAgreed(event.target.checked)} /> Đã hỏi, bác sĩ đồng ý nhận thêm</label>}
          </div>}

          <div><label htmlFor="late-reason" className="form-label">Lý do (không bắt buộc)</label><textarea id="late-reason" className="form-input" rows={2} maxLength={255} value={reason} disabled={submitting} onChange={event => setReason(event.target.value)} /></div>
        </div>}

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn btn-secondary" disabled={submitting} onClick={onClose}>Đóng</button>
          <button type="button" className="btn btn-primary" disabled={!canSubmit} onClick={() => void handleSubmit()}>
            {submitting ? "Đang dời lịch..." : selected ? target?.extraSlot ? `Thêm chỗ vào khung ${time(selected.startTime)}, ${formatDoctorName(selected.doctorName)}` : `Xác nhận sang khung ${time(selected.startTime)}, ${formatDoctorName(selected.doctorName)}` : "Chọn khung để xác nhận"}
          </button>
        </div>
      </div>
    </div>
  );
}
