// Modal sua 1 slot don le da ton tai: doi dich vu, gio, so BN, phong
import { useState, useEffect } from "react";
import { toast } from "sonner";
import {
  updateDoctorSchedule,
  type DoctorScheduleResponse,
  type UpdateDoctorScheduleRequest,
} from "../../../api/scheduleApi";
import type { RoomResponse } from "../../../types/room";
import { getErrorMessage } from "../../../utils/errorUtils";
import DialogA11y from "../../../components/shared/DialogA11y";

interface ServiceOption {
  serviceId: number;
  serviceName: string;
  serviceType: number;
  durationMinutes: number;
}

interface EditSlotModalProps {
  open: boolean;
  target: DoctorScheduleResponse | null;
  services: ServiceOption[];
  rooms: RoomResponse[];
  onClose: () => void;
  onSaved: () => void;
}

export function EditSlotModal({
  open,
  target,
  services,
  rooms,
  onClose,
  onSaved,
}: EditSlotModalProps) {
  const [serviceId, setServiceId] = useState<number | "">("");
  const [roomId, setRoomId] = useState<string>("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [maxSlots, setMaxSlots] = useState(5);
  const [submitting, setSubmitting] = useState(false);
  const [maxSlotsError, setMaxSlotsError] = useState<string | null>(null);

  // Dien form tu du lieu slot dang sua, dung setTimeout tranh flicker khi dong/mo
  useEffect(() => {
    const timer = setTimeout(() => {
      if (target) {
        setServiceId(target.serviceId);
        setRoomId(target.roomId?.toString() ?? "");
        setStartTime(target.startTime.slice(0, 5));
        setEndTime(target.endTime.slice(0, 5));
        setMaxSlots(target.maxSlots);
        setMaxSlotsError(null);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [target, open]);

  if (!open || !target) return null;

  const handleSubmit = async () => {
    if (!serviceId) { toast.error("Vui lòng chọn dịch vụ"); return; }
    if (!roomId) { toast.error("Vui lòng chọn phòng khám"); return; }
    if (!startTime || !endTime) { toast.error("Vui lòng nhập giờ"); return; }
    if (maxSlots < 1) {
      setMaxSlotsError("Số bệnh nhân tối thiểu là 1");
      return;
    }
    if (maxSlots < target.currentSlots) {
      setMaxSlotsError(`Không được thấp hơn số BN hiện tại (${target.currentSlots})`);
      return;
    }
    setMaxSlotsError(null);
    setSubmitting(true);
    try {
      const payload: UpdateDoctorScheduleRequest = {
        serviceId: serviceId as number,
        roomId: Number(roomId),
        startTime,
        endTime,
        maxSlots,
      };
      await updateDoctorSchedule(target.doctorScheduleId, payload);
      toast.success("Cập nhật lịch thành công");
      onSaved();
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err, "Cập nhật thất bại"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <DialogA11y onClose={onClose} />
      <div className="card w-full max-w-lg mx-4 p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-medium text-neutral-800">Sửa khung giờ làm việc</h2>
          <button
            onClick={onClose}
            className="text-neutral-400 hover:text-neutral-600 text-xl leading-none"
          >
            ×
          </button>
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-sm text-neutral-600">Dịch vụ *</label>
            <select
              className="form-input"
              value={serviceId}
              onChange={(e) => setServiceId(Number(e.target.value))}
            >
              <option value="">-- Chọn dịch vụ --</option>
              {services.map((s) => (
                <option key={s.serviceId} value={s.serviceId}>
                  {s.serviceName}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-sm text-neutral-600">Giờ bắt đầu</label>
              <input
                type="time"
                className="form-input"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-sm text-neutral-600">Giờ kết thúc</label>
              <input
                type="time"
                className="form-input"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-sm text-neutral-600">Số bệnh nhân tối đa *</label>
            <input
              type="number"
              className={`form-input ${maxSlotsError ? "border-red-400 focus:ring-red-300" : ""}`}
              min={1}
              value={maxSlots}
              onChange={(e) => {
                setMaxSlots(Number(e.target.value));
                setMaxSlotsError(null);
              }}
            />
            {maxSlotsError ? (
              <p className="text-xs text-red-500">{maxSlotsError}</p>
            ) : (
              <p className="text-xs text-neutral-400">
                Đang có {target.currentSlots} BN — không được đặt thấp hơn
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-sm text-neutral-600">Phòng khám *</label>
            <select
              className="form-input"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
            >
              <option value="">-- Chọn phòng khám --</option>
              {rooms.map((r) => (
                <option key={r.roomId} value={r.roomId}>
                  Phòng {r.roomName} — {r.departmentName}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex gap-2 justify-end pt-2">
          <button className="btn btn-secondary" onClick={onClose} disabled={submitting}>
            Huỷ
          </button>
          <button className="btn btn-primary" onClick={handleSubmit} disabled={submitting}>
            {submitting ? "Đang lưu..." : "Cập nhật"}
          </button>
        </div>
      </div>
    </div>
  );
}
