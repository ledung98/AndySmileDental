import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { X, Clock, AlertCircle } from "lucide-react";
import {
  getAvailableSlotsToday,
  emergencyReschedule,
  type EmergencySlotResponse,
} from "../../api/receptionistApi";
import { getErrorMessage } from "../../utils/errorUtils";
import DialogA11y from "../../components/shared/DialogA11y";

interface Props {
  bookingId: string;
  patientName: string;
  currentStartTime: string;
  currentEndTime: string;
  onClose: () => void;
  onSuccess: (newStartTime: string) => void;
}

const fmtTime = (t: string) => t?.slice(0, 5) ?? "—";

export default function EmergencyRescheduleModal({
  bookingId,
  patientName,
  currentStartTime,
  currentEndTime,
  onClose,
  onSuccess,
}: Props) {
  const [slots, setSlots] = useState<EmergencySlotResponse[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(true);
  const [selectedScheduleId, setSelectedScheduleId] = useState<string>("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Giữ onClose mới nhất trong ref: cha thường truyền hàm inline, đưa vào deps sẽ làm tải lại slot mỗi lần render
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  // Tải danh sách slot khả dụng khi modal mở
  useEffect(() => {
    const load = async () => {
      setLoadingSlots(true);
      try {
        const res = await getAvailableSlotsToday(bookingId);
        setSlots(res.data.data);
      } catch (err) {
        toast.error(getErrorMessage(err, "Không thể tải danh sách slot"));
        onCloseRef.current();
      } finally {
        setLoadingSlots(false);
      }
    };
    load();
  }, [bookingId]);

  const handleConfirm = async () => {
    if (!selectedScheduleId) {
      toast.warning("Vui lòng chọn slot mới.");
      return;
    }
    if (!reason.trim()) {
      toast.warning("Vui lòng nhập lý do dời lịch.");
      return;
    }

    setSubmitting(true);
    try {
      const selectedSlot = slots.find((s) => s.doctorScheduleId === selectedScheduleId);
      await emergencyReschedule(bookingId, {
        newDoctorScheduleId: selectedScheduleId,
        reason: reason.trim(),
      });
      toast.success(
        `Đã dời lịch ${patientName} sang ${fmtTime(selectedSlot?.startTime ?? "")} thành công.`
      );
      onSuccess(selectedSlot?.startTime ?? "");
    } catch (err) {
      toast.error(getErrorMessage(err, "Dời lịch thất bại, vui lòng thử lại"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/40">
      <DialogA11y onClose={onClose} />
      <div className="card w-full max-w-lg mx-4 space-y-4 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-medium text-neutral-800">Dời lịch khẩn cấp</h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              {patientName} · Slot hiện tại: {fmtTime(currentStartTime)} – {fmtTime(currentEndTime)}
            </p>
          </div>
          <button
            className="text-neutral-400 hover:text-neutral-600 transition-colors"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        {/* Chú ý */}
        <div className="flex items-start gap-2 rounded-xl border border-dental-200 bg-dental-50 px-3 py-2.5 text-xs text-dental-700">
          <AlertCircle size={14} className="mt-0.5 shrink-0" />
          <span>
            Chỉ hiển thị slot cùng ngày, cùng bác sĩ, còn chỗ trống. Slot hiện tại sẽ được giải phóng.
          </span>
        </div>

        {/* Danh sách slot */}
        <div className="space-y-2">
          <p className="text-xs font-medium text-neutral-600">Chọn khung giờ mới</p>

          {loadingSlots && (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-14 rounded-xl bg-neutral-100 animate-pulse" />
              ))}
            </div>
          )}

          {!loadingSlots && slots.length === 0 && (
            <div className="rounded-xl border border-neutral-200 py-8 text-center text-sm text-neutral-400">
              <Clock size={28} className="mx-auto mb-2 opacity-30" />
              Không có slot nào khả dụng cùng ngày hôm nay
            </div>
          )}

          {!loadingSlots &&
            slots.map((slot) => {
              const selected = selectedScheduleId === slot.doctorScheduleId;
              return (
                <button
                  key={slot.doctorScheduleId}
                  className={[
                    "w-full text-left rounded-xl border px-4 py-3 transition-all",
                    selected
                      ? "border-dental-500 bg-dental-50"
                      : "border-neutral-200 hover:border-neutral-300 bg-surface-raised",
                  ].join(" ")}
                  onClick={() => setSelectedScheduleId(slot.doctorScheduleId)}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Clock size={13} className={selected ? "text-dental-600" : "text-neutral-400"} />
                      <span className={`text-sm font-medium ${selected ? "text-dental-700" : "text-neutral-800"}`}>
                        {fmtTime(slot.startTime)} – {fmtTime(slot.endTime)}
                      </span>
                    </div>
                    <span className="text-xs text-neutral-400">
                      Còn {slot.remainingSlots} chỗ
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-neutral-500">
                    {slot.roomName ? `Phòng ${slot.roomName}` : ""}
                    {slot.serviceName ? ` · ${slot.serviceName}` : ""}
                  </div>
                </button>
              );
            })}
        </div>

        {/* Lý do dời lịch */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-neutral-600">
            Lý do dời lịch <span className="text-red-500">*</span>
          </label>
          <textarea
            className="form-input w-full resize-none"
            rows={2}
            placeholder="Ví dụ: Bệnh nhân đến trễ, không kịp khung giờ ban đầu..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>

        {/* Footer actions */}
        <div className="flex justify-end gap-2 pt-1">
          <button className="btn btn-secondary text-sm" onClick={onClose} disabled={submitting}>
            Huỷ
          </button>
          <button
            className="btn btn-primary text-sm inline-flex items-center gap-2"
            disabled={submitting || !selectedScheduleId || !reason.trim() || loadingSlots}
            onClick={handleConfirm}
          >
            {submitting && (
              <span className="inline-block w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            )}
            Xác nhận dời lịch
          </button>
        </div>
      </div>
    </div>
  );
}
