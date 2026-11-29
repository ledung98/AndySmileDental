import { Calendar, ChevronLeft, ChevronRight, Shield, RefreshCw, Clock, Plus, Check } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type {
  DentalServiceItem,
  AvailableSlotItem,
  PatientProfileResponse,
} from "../../../api/bookingPublicApi";
import { fmtTime, RELATIONSHIP_LABELS } from "./bookingFlowConstants";
import { saveBookingDraft } from "./bookingFlowDraft";
import BookingFlowReveal from "./BookingFlowReveal";

interface Step4ConfirmProps {
  selectedService: DentalServiceItem;
  selectedSlot: AvailableSlotItem;
  profiles: PatientProfileResponse[];
  selectedProfileId: string;
  setSelectedProfileId: (v: string) => void;
  note: string;
  setNote: (v: string) => void;
  submitting: boolean;
  isPatient: boolean;
  onSubmit: () => void;
  onBack: () => void;
}

export default function BookingFlowStep4Confirm({
  selectedService,
  selectedSlot,
  profiles,
  selectedProfileId,
  setSelectedProfileId,
  note,
  setNote,
  submitting,
  isPatient,
  onSubmit,
  onBack,
}: Step4ConfirmProps) {
  const navigate = useNavigate();

  const dateStr = new Date(selectedSlot.workDate + "T00:00:00").toLocaleDateString("vi-VN", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center gap-2">
        <Calendar size={18} className="text-dental-500 shrink-0" />
        <h2 className="font-medium text-neutral-700">Xác nhận đặt lịch</h2>
      </div>

      {/* ── Voucher card ── */}
      <BookingFlowReveal>
        <div className="rounded-2xl overflow-hidden border border-dental-200 shadow-sm">
          {/* Header của voucher — dental-900 */}
          <div className="bg-dental-900 px-5 py-4">
            <p className="text-xs text-dental-300 font-medium uppercase tracking-wider mb-1">
              Dịch vụ khám
            </p>
            <p className="text-lg font-medium text-white leading-snug">
              {selectedService.serviceName}
            </p>
            <p className="text-sm text-dental-200/80 mt-0.5">
              {selectedService.departmentName}
            </p>
          </div>

          {/* Đường cắt răng cưa giữa header và body */}
          <div className="relative bg-white">
            <div className="absolute -top-3.5 left-0 right-0 flex justify-between px-3 pointer-events-none">
              {Array.from({ length: 22 }).map((_, i) => (
                <div key={i} className="w-3.5 h-3.5 rounded-full bg-neutral-100" />
              ))}
            </div>
          </div>

          {/* Body voucher */}
          <div className="bg-white px-5 pt-6 pb-5">
            {/* 2-column info grid */}
            <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div>
                <p className="text-xs text-neutral-400 mb-0.5">Bác sĩ</p>
                <p className="font-medium text-neutral-800">{selectedSlot.doctorName}</p>
              </div>
              <div>
                <p className="text-xs text-neutral-400 mb-0.5">Ngày khám</p>
                <p className="font-medium text-neutral-800">{dateStr}</p>
              </div>
              <div>
                <p className="text-xs text-neutral-400 mb-0.5">Giờ khám</p>
                <p className="font-medium text-dental-700">
                  {fmtTime(selectedSlot.startTime)}
                </p>
              </div>
              {selectedSlot.roomName && (
                <div>
                  <p className="text-xs text-neutral-400 mb-0.5">Phòng</p>
                  <p className="font-medium text-neutral-800">{selectedSlot.roomName}</p>
                </div>
              )}
            </div>

            {/* Divider + giá */}
            <div className="mt-4 pt-3 border-t border-dashed border-dental-100 flex items-center justify-between">
              <span className="text-xs text-neutral-400">Chi phí dự kiến</span>
              <span className="text-base font-medium text-dental-600">
                {selectedService.price > 0
                  ? selectedService.price.toLocaleString("vi-VN") + "đ"
                  : "Miễn phí"}
              </span>
            </div>
          </div>
        </div>
      </BookingFlowReveal>

      {/* ── Chọn hồ sơ bệnh nhân — card grid thay <select> ── */}
      <BookingFlowReveal delay={80}>
        <div className="space-y-2.5">
          <p className="form-label">Hồ sơ bệnh nhân</p>

          {profiles.length === 0 ? (
            <div className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50 px-4 py-4 flex items-center justify-between gap-3">
              <p className="text-sm text-neutral-500">Chưa có hồ sơ bệnh nhân.</p>
              <button
                className="btn btn-secondary text-xs shrink-0 flex items-center gap-1"
                onClick={() => {
                  saveBookingDraft({ selectedService, selectedSlot, note });
                  navigate("/patient/profiles");
                }}
              >
                <Plus size={13} /> Tạo hồ sơ
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {profiles.map((p) => {
                const selected = p.patientProfileId === selectedProfileId;
                const relationLabel = RELATIONSHIP_LABELS[p.relationshipType] ?? "Khác";
                const initials = p.fullName
                  .split(" ")
                  .slice(-2)
                  .map((w) => w[0])
                  .join("")
                  .toUpperCase();
                return (
                  <button
                    key={p.patientProfileId}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setSelectedProfileId(p.patientProfileId)}
                    className={[
                      "w-full text-left rounded-xl border px-3.5 py-3 transition-all flex items-center gap-3",
                      selected
                        ? "border-dental-400 bg-dental-50 ring-2 ring-dental-100"
                        : "border-neutral-200 bg-white hover:border-dental-200 hover:bg-dental-50/30",
                    ].join(" ")}
                  >
                    {/* Avatar chữ cái */}
                    <div
                      className={[
                        "w-9 h-9 rounded-full flex items-center justify-center shrink-0 text-sm font-medium",
                        selected
                          ? "bg-dental-600 text-white"
                          : "bg-neutral-100 text-neutral-600",
                      ].join(" ")}
                    >
                      {selected ? <Check size={16} strokeWidth={2.5} /> : initials}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-neutral-800 truncate">
                        {p.fullName}
                      </p>
                      <p className="text-xs text-neutral-400 mt-0.5">
                        {relationLabel}
                        {p.defaultProfile && (
                          <span className="ml-2 text-dental-500">· Mặc định</span>
                        )}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </BookingFlowReveal>

      {/* ── Ghi chú ── */}
      <BookingFlowReveal delay={120}>
        <div>
          <label className="form-label" htmlFor="booking-note">
            Ghi chú <span className="text-neutral-400 font-normal">(không bắt buộc)</span>
          </label>
          <textarea
            id="booking-note"
            maxLength={500}
            className="form-input w-full resize-none"
            rows={2}
            placeholder="Triệu chứng, yêu cầu đặc biệt..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
      </BookingFlowReveal>

      {/* ── Trust signals ── */}
      <BookingFlowReveal delay={150}>
        <div className="rounded-xl border border-neutral-100 bg-neutral-50 px-4 py-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div className="flex items-center gap-2 text-xs text-neutral-500">
            <Shield size={14} className="text-dental-400 shrink-0" />
            <span>Bảo mật thông tin y tế</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-neutral-500">
            <Clock size={14} className="text-dental-400 shrink-0" />
            <span>Lịch được ghi nhận ngay</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-neutral-500">
            <RefreshCw size={14} className="text-dental-400 shrink-0" />
            <span>Huỷ trực tuyến trong Lịch hẹn của tôi</span>
          </div>
        </div>
      </BookingFlowReveal>

      {/* ── Action buttons ── */}
      <BookingFlowReveal delay={180}>
        <div className="flex gap-3 pt-1">
          <button className="btn btn-secondary" onClick={onBack}>
            <ChevronLeft size={14} /> Quay lại
          </button>
          <button
            className="btn btn-primary flex-1"
            disabled={submitting || (isPatient && !selectedProfileId)}
            onClick={onSubmit}
          >
            {submitting ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Đang xử lý...
              </span>
            ) : (
              <>
                Xác nhận đặt lịch
                <ChevronRight size={14} />
              </>
            )}
          </button>
        </div>
      </BookingFlowReveal>
    </div>
  );
}
