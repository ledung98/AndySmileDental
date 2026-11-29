import { useState } from "react";
import { AlertTriangle, Check, ChevronLeft, Plus } from "lucide-react";
import type {
  DentalServiceItem,
  AvailableSlotItem,
  PatientProfileResponse,
} from "../../../api/bookingPublicApi";
import { RELATIONSHIP_LABELS, fmtPrice } from "./bookingFlowConstants";
import { fmtDayMonth, fmtLongDate, fmtTimeRange, dowShort } from "./bookingFlowDates";

// Khung vừa hết chỗ lúc bấm xác nhận: giữ hồ sơ và ghi chú, gợi ý tối đa 3 khung gần nhất
export interface SlotConflict {
  time: string;
  loading: boolean;
  alternatives: AvailableSlotItem[];
}

interface Step4ConfirmProps {
  selectedService: DentalServiceItem;
  selectedSlot: AvailableSlotItem;
  profiles: PatientProfileResponse[];
  // patientProfileId -> ngày khám của lịch đang mở; hồ sơ có lịch mở không đặt thêm được
  profileLocks: Record<string, string>;
  selectedProfileId: string;
  setSelectedProfileId: (v: string) => void;
  note: string;
  setNote: (v: string) => void;
  submitting: boolean;
  isPatient: boolean;
  conflict: SlotConflict | null;
  onPickAlternative: (slot: AvailableSlotItem) => void;
  onCreateProfile: () => void;
  onSubmit: () => void;
  onBack: () => void;
}

const VISIBLE_PROFILES = 4;
const NOTE_MAX = 500;

const initials = (name: string) =>
  name.split(" ").filter(Boolean).slice(-2).map((w) => w[0]).join("").toUpperCase();

export default function BookingFlowStep4Confirm({
  selectedService,
  selectedSlot,
  profiles,
  profileLocks,
  selectedProfileId,
  setSelectedProfileId,
  note,
  setNote,
  submitting,
  isPatient,
  conflict,
  onPickAlternative,
  onCreateProfile,
  onSubmit,
  onBack,
}: Step4ConfirmProps) {
  const [showAllProfiles, setShowAllProfiles] = useState(false);
  const timeRange = fmtTimeRange(selectedSlot.startTime, selectedSlot.endTime, selectedService.durationMinutes);

  // Hồ sơ đang chọn luôn nằm trong phần hiển thị, kể cả khi danh sách đang thu gọn
  const selectedIndex = profiles.findIndex((p) => p.patientProfileId === selectedProfileId);
  const visibleProfiles = showAllProfiles || profiles.length <= VISIBLE_PROFILES
    ? profiles
    : profiles.filter((_, i) => i < VISIBLE_PROFILES || i === selectedIndex);
  const hiddenCount = profiles.length - visibleProfiles.length;
  const allLocked = profiles.length > 0 && profiles.every((p) => profileLocks[p.patientProfileId]);
  const selectedLocked = !!profileLocks[selectedProfileId];

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-medium text-neutral-800">Xác nhận đặt lịch</h2>

      {/* Khung vừa hết chỗ: gợi ý khung thay thế, không tự đổi khi bệnh nhân chưa chọn */}
      {conflict && (
        <div role="alert" className="rounded-2xl bg-amber-50 border border-amber-200 dark:bg-amber-500/10 dark:border-amber-500/30 p-4 space-y-3">
          <div className="flex gap-2">
            <AlertTriangle size={16} className="text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
                Khung {conflict.time} vừa có người đặt hết chỗ
              </p>
              <p className="text-xs text-amber-800 dark:text-amber-200 mt-0.5">
                Hồ sơ và ghi chú của bạn vẫn giữ nguyên. Chọn một khung gần nhất bên dưới rồi xác nhận lại.
              </p>
            </div>
          </div>
          {conflict.loading ? (
            <p className="text-xs text-amber-800 dark:text-amber-200">Đang tìm khung gần nhất...</p>
          ) : conflict.alternatives.length === 0 ? (
            <button type="button" className="btn btn-secondary text-xs" onClick={onBack}>
              Chọn khung giờ khác
            </button>
          ) : (
            <div className="flex flex-wrap gap-2">
              {conflict.alternatives.map((alt) => (
                <button
                  key={alt.doctorScheduleId}
                  type="button"
                  className="btn btn-secondary text-xs min-h-10 tabular-nums"
                  onClick={() => onPickAlternative(alt)}
                >
                  {alt.workDate !== selectedSlot.workDate ? `${dowShort(alt.workDate)} ${fmtDayMonth(alt.workDate)} ` : ""}
                  {alt.startTime.slice(0, 5)} · còn {alt.remainingSlots} chỗ
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tóm tắt ở điện thoại; máy tính đã có cột "Lựa chọn của bạn" */}
      <div className="lg:hidden rounded-2xl border border-dental-100 bg-dental-50/60 dark:bg-dental-500/10 dark:border-dental-500/20 p-4 space-y-1 text-sm">
        <p className="font-medium text-neutral-800">{selectedService.serviceName}</p>
        <p className="text-neutral-600">{fmtLongDate(selectedSlot.workDate)} · {timeRange}</p>
        <p className="text-neutral-600">
          {selectedSlot.doctorName}
          {selectedSlot.roomName ? ` · ${selectedSlot.roomName}` : ""}
        </p>
        <p className="text-neutral-600">Chi phí dự kiến: {fmtPrice(selectedService.price)}</p>
      </div>

      {/* Đặt cho ai: hồ sơ đã có lịch đang mở được khoá sẵn */}
      <div className="space-y-2.5">
        <p id="booking-profile-label" className="form-label">Đặt cho ai</p>
        {profiles.length === 0 ? (
          <div className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50 px-4 py-4 flex items-center justify-between gap-3">
            <p className="text-sm text-neutral-500">Chưa có hồ sơ bệnh nhân.</p>
            <button type="button" className="btn btn-secondary text-xs shrink-0" onClick={onCreateProfile}>
              <Plus size={13} /> Tạo hồ sơ
            </button>
          </div>
        ) : (
          <>
            <div role="radiogroup" aria-labelledby="booking-profile-label" className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {visibleProfiles.map((p) => {
                const selected = p.patientProfileId === selectedProfileId;
                const lockedDate = profileLocks[p.patientProfileId];
                return (
                  <button
                    key={p.patientProfileId}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-disabled={!!lockedDate}
                    disabled={!!lockedDate}
                    onClick={() => setSelectedProfileId(p.patientProfileId)}
                    className={[
                      "w-full text-left rounded-xl border px-3.5 py-3 transition-colors flex items-center gap-3",
                      lockedDate
                        ? "border-neutral-100 bg-neutral-50 opacity-75 cursor-not-allowed"
                        : selected
                          ? "border-dental-500 bg-dental-50 dark:bg-dental-500/15"
                          : "border-neutral-200 bg-white hover:border-dental-300",
                    ].join(" ")}
                  >
                    <span
                      className={[
                        "w-9 h-9 rounded-full flex items-center justify-center shrink-0 text-xs font-semibold",
                        selected ? "bg-dental-600 text-white" : "bg-dental-100 text-dental-700 dark:bg-dental-500/20 dark:text-dental-200",
                      ].join(" ")}
                    >
                      {selected ? <Check size={16} strokeWidth={2.5} aria-hidden="true" /> : initials(p.fullName)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-neutral-800 truncate">{p.fullName}</span>
                      <span className="block text-xs text-neutral-500 mt-0.5">
                        {RELATIONSHIP_LABELS[p.relationshipType] ?? "Khác"}
                        {p.defaultProfile ? " · mặc định" : ""}
                      </span>
                    </span>
                    {lockedDate && (
                      <span className="badge badge-warning text-[10px] shrink-0">Đã có lịch {fmtDayMonth(lockedDate)}</span>
                    )}
                  </button>
                );
              })}
            </div>
            {hiddenCount > 0 && (
              <button type="button" className="text-xs text-dental-700 dark:text-dental-200 underline underline-offset-2" onClick={() => setShowAllProfiles(true)}>
                Xem thêm {hiddenCount} hồ sơ
              </button>
            )}
            <p className="text-xs text-neutral-500">
              Mỗi hồ sơ chỉ giữ một lịch hẹn đang chờ khám. Hồ sơ đã có lịch được khoá sẵn.
              {allLocked && " Tất cả hồ sơ đều đang có lịch: huỷ lịch cũ trong Lịch hẹn của tôi hoặc tạo hồ sơ người thân mới."}
            </p>
            {allLocked && (
              <button type="button" className="btn btn-secondary text-xs" onClick={onCreateProfile}>
                <Plus size={13} /> Tạo hồ sơ người thân
              </button>
            )}
          </>
        )}
      </div>

      <div>
        <label className="form-label" htmlFor="booking-note">
          Ghi chú cho bác sĩ <span className="text-neutral-400 font-normal">(không bắt buộc)</span>
        </label>
        <textarea
          id="booking-note"
          maxLength={NOTE_MAX}
          className="form-input w-full resize-none"
          rows={2}
          placeholder="Triệu chứng, yêu cầu đặc biệt..."
          value={note}
          onChange={(e) => setNote(e.target.value)}
          aria-describedby="booking-note-count"
        />
        <p id="booking-note-count" className="text-xs text-neutral-400 text-right mt-1 tabular-nums">
          {note.length}/{NOTE_MAX}
        </p>
      </div>

      <p className="rounded-xl bg-neutral-50 px-4 py-3 text-xs text-neutral-600 leading-relaxed">
        Lịch được ghi nhận ngay sau khi bấm xác nhận. Bạn có thể huỷ trong mục Lịch hẹn của tôi trước ngày khám.
        Đổi lịch chỉ áp dụng cho lịch tái khám do bác sĩ hẹn.
      </p>

      {/* Thanh hành động dính đáy màn hình khi cuộn, để nút xác nhận không bị đẩy xuống dưới danh sách hồ sơ dài */}
      <div className="sticky bottom-0 -mx-6 -mb-6 px-6 py-3 bg-white border-t border-neutral-100 flex items-center gap-3 z-10">
        <button type="button" className="btn btn-secondary" onClick={onBack} disabled={submitting}>
          <ChevronLeft size={14} /> Quay lại
        </button>
        <div className="hidden sm:block flex-1 min-w-0 text-xs text-neutral-500 truncate">
          {fmtLongDate(selectedSlot.workDate)} · {timeRange}
        </div>
        <button
          type="button"
          className="btn btn-primary flex-1 sm:flex-none"
          disabled={submitting || (isPatient && (!selectedProfileId || selectedLocked)) || !!conflict}
          onClick={onSubmit}
        >
          {submitting ? (
            <span className="flex items-center gap-2">
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full motion-safe:animate-spin" />
              Đang xử lý...
            </span>
          ) : (
            "Xác nhận đặt lịch"
          )}
        </button>
      </div>
    </div>
  );
}
