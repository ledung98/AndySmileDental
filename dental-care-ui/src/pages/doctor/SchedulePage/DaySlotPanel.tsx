// Panel hien thi danh sach slot cua ngay duoc chon, cho phep sua, khoa, xoa slot
import { useState } from "react";
import { toast } from "sonner";
import { CalendarPlus } from "lucide-react";
import {
  deleteDoctorSchedule,
  lockDoctorSchedule,
  type DoctorScheduleResponse,
} from "../../../api/scheduleApi";
import { getErrorMessage } from "../../../utils/errorUtils";
import ConfirmModal from "../../../components/shared/ConfirmModal";
import { toISODate, confirmStatusLabel, confirmStatusClass, slotStatusLabel, slotStatusClass } from "./constants";

interface DaySlotPanelProps {
  selectedDate: Date | null;
  slots: DoctorScheduleResponse[];
  onCreateClick: () => void;
  onEditClick: (slot: DoctorScheduleResponse) => void;
  onDelete: (id: string) => void;
  onLock: (id: string) => void;
  onReregisterClick?: () => void;
}

export function DaySlotPanel({
  selectedDate,
  slots,
  onCreateClick,
  onEditClick,
  onDelete,
  onLock,
  onReregisterClick,
}: DaySlotPanelProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [lockingId, setLockingId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [confirmLock, setConfirmLock] = useState<string | null>(null);

  if (!selectedDate) return null;

  const dateStr = toISODate(selectedDate);
  const daySlots = slots.filter((s) => s.workDate === dateStr);
  const weekdays = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
  const dayOfWeek = weekdays[(selectedDate.getDay() + 6) % 7];

  // Mô tả cụ thể khung giờ đang được xác nhận, để hộp thoại nêu rõ đối tượng bị tác động
  const describeSlot = (id: string | null): string => {
    const slot = daySlots.find((s) => s.doctorScheduleId === id);
    if (!slot) return "này";
    return `${slot.startTime.slice(0, 5)}–${slot.endTime.slice(0, 5)} ngày ${selectedDate.toLocaleDateString("vi-VN")}`;
  };

  const handleDeleteConfirmed = async () => {
    if (!confirmDelete) return;
    const id = confirmDelete;
    setConfirmDelete(null);
    setDeletingId(id);
    try {
      await deleteDoctorSchedule(id);
      toast.success("Đã xoá slot");
      onDelete(id);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể xoá slot này"));
    } finally {
      setDeletingId(null);
    }
  };

  const handleLockConfirmed = async () => {
    if (!confirmLock) return;
    const id = confirmLock;
    setConfirmLock(null);
    setLockingId(id);
    try {
      await lockDoctorSchedule(id);
      toast.success("Đã khoá slot");
      onLock(id);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể khoá slot"));
    } finally {
      setLockingId(null);
    }
  };

  return (
    <>
      <div className="card p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-neutral-400 dark:text-neutral-500 uppercase tracking-wide">{dayOfWeek}</p>
            <p className="text-base font-medium text-neutral-800 dark:text-neutral-200">
              {selectedDate.getDate()}/{selectedDate.getMonth() + 1}/{selectedDate.getFullYear()}
            </p>
          </div>
          <button className="btn btn-primary text-sm" onClick={onCreateClick}>
            + Đăng ký ca khám
          </button>
        </div>

        {/* Empty state khi ngay khong co slot */}
        {daySlots.length === 0 && (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 py-10 text-center dark:border-neutral-700 dark:bg-neutral-800/50">
            <div className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center mx-auto mb-3 dark:bg-neutral-700">
              <CalendarPlus size={18} className="text-neutral-400 dark:text-neutral-500" />
            </div>
            <p className="text-sm font-medium text-neutral-600 dark:text-neutral-400">Chưa có ca khám trong ngày này</p>
            <p className="mt-1 text-xs text-neutral-400 dark:text-neutral-500">Đăng ký ca khám để bắt đầu nhận bệnh nhân</p>
          </div>
        )}

        {daySlots.length > 0 && (
          <div className="flex flex-col gap-3">
            {daySlots
              .sort((a, b) => a.startTime.localeCompare(b.startTime))
              .map((slot) => (
                <div
                  key={slot.doctorScheduleId}
                  className="border border-neutral-200 rounded-xl p-4 flex flex-col gap-2 dark:border-neutral-700 dark:bg-neutral-800/40"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-col gap-1">
                      <p className="text-sm font-medium text-neutral-800 dark:text-neutral-200">
                        {slot.startTime.slice(0, 5)} – {slot.endTime.slice(0, 5)}
                      </p>
                      <p className="text-xs text-neutral-600 dark:text-neutral-400">{slot.serviceName}</p>
                      {slot.roomName && (
                        <p className="text-xs text-neutral-400 dark:text-neutral-500">Phòng: {slot.roomName}</p>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className={confirmStatusClass(slot.confirmStatus)}>
                        {confirmStatusLabel(slot.confirmStatus)}
                      </span>
                      <span className={slotStatusClass(slot.status)}>
                        {slotStatusLabel(slot.status)}
                      </span>
                    </div>
                  </div>

                  {/* Thanh tien do so BN da dat */}
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 bg-neutral-100 rounded-full overflow-hidden dark:bg-neutral-700">
                      <div
                        className="h-full bg-dental-500 rounded-full transition-all"
                        style={{ width: `${Math.min(100, (slot.currentSlots / slot.maxSlots) * 100)}%` }}
                      />
                    </div>
                    <span className="text-xs text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                      {slot.currentSlots}/{slot.maxSlots} BN
                    </span>
                  </div>

                  {/* Canh bao slot bi tu choi */}
                  {slot.confirmStatus === 3 && (
                    <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2.5 space-y-2 dark:bg-red-950/40 dark:border-red-900">
                      {slot.rejectReason && (
                        <p className="text-xs text-red-600 font-medium dark:text-red-400">
                          Lý do từ chối: {slot.rejectReason}
                        </p>
                      )}
                      <p className="text-xs text-red-500 dark:text-red-400">
                        Xoá slot này rồi đăng ký lại với khung giờ hoặc dịch vụ phù hợp hơn.
                      </p>
                      <div className="flex gap-2 flex-wrap">
                        {slot.currentSlots === 0 && (
                          <button
                            className="btn text-xs py-1 px-3 bg-red-50 text-red-600 hover:bg-red-100 rounded-xl border border-red-200"
                            onClick={() => setConfirmDelete(slot.doctorScheduleId)}
                            disabled={deletingId === slot.doctorScheduleId}
                          >
                            {deletingId === slot.doctorScheduleId ? "Đang xoá..." : "Xoá slot này"}
                          </button>
                        )}
                        {onReregisterClick && (
                          <button
                            className="btn text-xs py-1 px-3 bg-surface-raised text-dental-600 hover:bg-dental-50 rounded-xl border border-dental-300"
                            onClick={onReregisterClick}
                          >
                            Đăng ký lại ngày này
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {slot.confirmStatus !== 3 && (
                    <div className="flex gap-2 pt-1">
                      {slot.status < 2 && (
                        <button
                          className="btn btn-secondary text-xs py-1"
                          onClick={() => onEditClick(slot)}
                        >
                          Sửa
                        </button>
                      )}
                      {slot.status === 0 && (
                        <button
                          className="btn btn-secondary text-xs py-1"
                          onClick={() => setConfirmLock(slot.doctorScheduleId)}
                          disabled={lockingId === slot.doctorScheduleId}
                        >
                          {lockingId === slot.doctorScheduleId ? "Đang khoá..." : "Khoá slot"}
                        </button>
                      )}
                      {slot.currentSlots === 0 && (
                        <button
                          className="btn text-xs py-1 bg-red-50 text-red-600 hover:bg-red-100 rounded-xl border border-red-200"
                          onClick={() => setConfirmDelete(slot.doctorScheduleId)}
                          disabled={deletingId === slot.doctorScheduleId}
                        >
                          {deletingId === slot.doctorScheduleId ? "Đang xoá..." : "Xoá"}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
          </div>
        )}
      </div>

      <ConfirmModal
        open={confirmDelete !== null}
        title={`Xoá khung giờ ${describeSlot(confirmDelete)}?`}
        message="Khung giờ sẽ bị xoá vĩnh viễn và không thể hoàn tác."
        confirmLabel="Xoá khung giờ"
        confirmVariant="danger"
        onConfirm={handleDeleteConfirmed}
        onCancel={() => setConfirmDelete(null)}
      />

      <ConfirmModal
        open={confirmLock !== null}
        title={`Khoá khung giờ ${describeSlot(confirmLock)}?`}
        message="Sau khi khoá, bệnh nhân sẽ không thể đặt lịch vào khung giờ này nữa."
        confirmLabel="Khoá khung giờ"
        confirmVariant="primary"
        onConfirm={handleLockConfirmed}
        onCancel={() => setConfirmLock(null)}
      />
    </>
  );
}
