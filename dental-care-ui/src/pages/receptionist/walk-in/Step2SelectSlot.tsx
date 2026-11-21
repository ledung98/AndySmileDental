import { CalendarCheck, CheckCircle2, ChevronLeft, ChevronRight, RefreshCw, X } from "lucide-react";
import { useState, useEffect } from "react";
import type {
  WalkInPatientSearchResult,
  WalkInAvailableSlotResponse,
} from "../../../api/receptionistApi";
import { fmtTime, todayIso, CONFIRM_STATUS_LABELS } from "./walkInHelpers";

// Skeleton một dòng slot
function SlotRowSkeleton() {
  return (
    <tr className="animate-pulse">
      {Array.from({ length: 7 }).map((_, i) => (
        <td key={i} className="px-4 py-3">
          <div className="h-4 bg-neutral-100 rounded w-full" />
        </td>
      ))}
    </tr>
  );
}

interface Props {
  selectedPatient: WalkInPatientSearchResult | null;
  onChangePatient: () => void;

  slotDate: string;
  onSlotDateChange: (date: string) => void;
  onReloadSlots: () => void;
  loadingSlots: boolean;
  lastUpdatedAt: Date | null;
  slots: WalkInAvailableSlotResponse[];

  selectedSlot: WalkInAvailableSlotResponse | null;
  onSelectSlot: (slot: WalkInAvailableSlotResponse | null) => void;

  bookingNote: string;
  onBookingNoteChange: (v: string) => void;

  onBack: () => void;
  onNext: () => void;
}

export default function Step2SelectSlot({
  selectedPatient,
  onChangePatient,
  slotDate,
  onSlotDateChange,
  onReloadSlots,
  loadingSlots,
  lastUpdatedAt,
  slots,
  selectedSlot,
  onSelectSlot,
  bookingNote,
  onBookingNoteChange,
  onBack,
  onNext,
}: Props) {
  // Hiện thị giờ cập nhật slot gần nhất để lễ tân biết slot có thể bị đặt bởi người khác
  const [lastUpdatedLabel, setLastUpdatedLabel] = useState<string>("");

  useEffect(() => {
    if (!lastUpdatedAt) return;
    const h = lastUpdatedAt.getHours().toString().padStart(2, "0");
    const m = lastUpdatedAt.getMinutes().toString().padStart(2, "0");
    setLastUpdatedLabel(`${h}:${m}`);
  }, [lastUpdatedAt]);
  return (
    <div className="space-y-4">
      {/* Thông tin bệnh nhân đã chọn */}
      <div className="card flex items-center justify-between gap-3 bg-dental-50 border border-dental-100">
        <div>
          <p className="text-xs text-dental-600 font-medium">Bệnh nhân đã chọn</p>
          <p className="text-sm font-medium text-neutral-800 mt-0.5">
            {selectedPatient?.fullName}
          </p>
          <p className="text-xs text-neutral-400">
            {selectedPatient?.patientCode}
            {selectedPatient?.phoneNumber ? ` · ${selectedPatient.phoneNumber}` : ""}
          </p>
        </div>
        <button
          className="text-neutral-400 hover:text-neutral-600"
          onClick={onChangePatient}
          title="Đổi bệnh nhân"
        >
          <X size={16} />
        </button>
      </div>

      {/* Chọn ngày + bảng slot */}
      <div className="card space-y-3">
        <div className="flex items-center gap-3 flex-wrap">
          <div>
            <label className="form-label">Ngày khám</label>
            <input
              type="date"
              className="form-input w-44"
              value={slotDate}
              min={todayIso()}
              onChange={(e) => onSlotDateChange(e.target.value)}
            />
          </div>
          <div className="mt-5 flex items-center gap-2">
            <button
              className="btn btn-secondary text-sm inline-flex items-center gap-1.5"
              onClick={onReloadSlots}
              disabled={loadingSlots}
            >
              <RefreshCw size={13} className={loadingSlots ? "animate-spin" : ""} />
              Tải lại
            </button>
            {lastUpdatedLabel && (
              <span className="text-xs text-neutral-400">
                Cập nhật lúc {lastUpdatedLabel}
              </span>
            )}
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-neutral-200">
          <table className="data-table w-full">
            <thead>
              <tr>
                <th>Giờ</th>
                <th>Bác sĩ</th>
                <th>Khoa</th>
                <th>Dịch vụ</th>
                <th>Phòng</th>
                <th>Còn chỗ</th>
                <th className="text-center">Chọn</th>
              </tr>
            </thead>
            <tbody>
              {loadingSlots &&
                Array.from({ length: 5 }).map((_, i) => <SlotRowSkeleton key={i} />)}

              {!loadingSlots && slots.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-4">
                    <div className="rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 py-10 text-center mx-4">
                      <div className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center mx-auto mb-3">
                        <CalendarCheck size={18} className="text-neutral-400" />
                      </div>
                      <p className="text-sm font-medium text-neutral-600">Không có lịch trống</p>
                      <p className="text-xs text-neutral-400 mt-1">Không có khung giờ nào còn chỗ trong ngày này.</p>
                    </div>
                  </td>
                </tr>
              )}

              {slots.map((slot) => {
                const isSelected =
                  selectedSlot?.doctorScheduleId === slot.doctorScheduleId;
                return (
                  <tr
                    key={slot.doctorScheduleId}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? "bg-dental-50" : "hover:bg-neutral-50"
                    }`}
                    onClick={() => onSelectSlot(isSelected ? null : slot)}
                  >
                    <td className="font-medium whitespace-nowrap">
                      {fmtTime(slot.startTime)} – {fmtTime(slot.endTime)}
                    </td>
                    <td>{slot.doctorName}</td>
                    <td className="text-neutral-500">
                      {slot.departmentName ?? "—"}
                    </td>
                    <td>{slot.serviceName}</td>
                    <td className="text-neutral-500">
                      {slot.roomName ?? "—"}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          slot.remainingSlots > 0 ? "badge-success" : "badge-danger"
                        }`}
                      >
                        {slot.remainingSlots} chỗ
                      </span>
                      {slot.confirmStatus === 0 && (
                        <span className="ml-1 text-xs text-neutral-500">
                          ({CONFIRM_STATUS_LABELS[0]})
                        </span>
                      )}
                    </td>
                    <td className="text-center">
                      {isSelected && (
                        <CheckCircle2 size={18} className="mx-auto text-dental-600" />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ghi chú — chỉ hiện khi đã chọn slot */}
      {selectedSlot && (
        <div className="card space-y-2">
          <label className="form-label">Ghi chú (tuỳ chọn)</label>
          <input
            className="form-input"
            placeholder="Ghi chú cho bác sĩ..."
            value={bookingNote}
            onChange={(e) => onBookingNoteChange(e.target.value)}
          />
        </div>
      )}

      {/* Điều hướng */}
      <div className="flex justify-between">
        <button
          className="btn btn-secondary inline-flex items-center gap-1.5"
          onClick={onBack}
        >
          <ChevronLeft size={14} />
          Quay lại
        </button>
        <button
          className="btn btn-primary inline-flex items-center gap-1.5"
          onClick={onNext}
          disabled={!selectedSlot}
        >
          Tiếp theo: Xác nhận
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}
