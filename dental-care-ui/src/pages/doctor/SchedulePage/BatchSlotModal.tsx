// Modal dang ky lich lam viec hang loat
// Layout 2 cot: trai=calendar+thong tin tuan, phai=thiet lap+grid slot
import type { DoctorScheduleResponse, BatchScheduleResult } from "../../../api/scheduleApi";
import type { RoomResponse } from "../../../types/room";
import type { ServiceOption } from "../../../types/serviceOption";
import {
  SLOT_TEMPLATES,
  SESSION_LABEL,
  SESSION_COLOR,
  SESSION_CHIP_SELECTED,
  toISODate,
  isToday,
} from "./constants";
import { useBatchSlotForm } from "./useBatchSlotForm";
import DialogA11y from "../../../components/shared/DialogA11y";

interface BatchSlotModalProps {
  open: boolean;
  services: ServiceOption[];
  rooms: RoomResponse[];
  doctorDepartmentName: string | null;
  preselectedDate: Date | null;
  existingSchedules: DoctorScheduleResponse[];
  onClose: () => void;
  onSaved: (result: BatchScheduleResult) => void;
}

export function BatchSlotModal({
  open,
  services,
  rooms,
  doctorDepartmentName,
  preselectedDate,
  existingSchedules,
  onClose,
  onSaved,
}: BatchSlotModalProps) {
  const {
    serviceId, setServiceId,
    roomId, setRoomId,
    selectedDates, selectedSlots,
    sessionMaxSlots, submitting,
    calYear, calMonth, calDays, todayStr,
    prevCalMonth, nextCalMonth,
    datesWithRejected, getDateSessionDots,
    weekStats, hasDateWithSchedule, totalSlots,
    toggleDate, toggleSlot, toggleSession,
    updateSessionMaxSlots, handleSubmit,
  } = useBatchSlotForm({ open, preselectedDate, existingSchedules, onSaved, onClose });

  if (!open) return null;

  const sessions: Array<"morning" | "afternoon" | "evening"> = ["morning", "afternoon", "evening"];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <DialogA11y onClose={onClose} />
      <div
        className="card bg-surface-raised flex flex-col w-full"
        style={{ maxWidth: 1280, maxHeight: "92vh" }}
      >
        {/* Header co dinh */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100 shrink-0">
          <div>
            <h2 className="text-base font-medium text-neutral-800">Đăng ký lịch làm việc</h2>
            {doctorDepartmentName && (
              <p className="text-xs text-neutral-400 mt-0.5">
                Khoa {doctorDepartmentName} — dịch vụ và phòng đã lọc theo khoa
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className="text-neutral-400 hover:text-neutral-600 text-xl leading-none p-1 ml-4"
          >
            ×
          </button>
        </div>

        {/* Body co scroll — 2 cot chinh */}
        <div className="flex-1 overflow-y-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-0 divide-y md:divide-y-0 md:divide-x divide-neutral-100">

            {/* COT TRAI: Mini calendar + thong tin tuan */}
            <div className="p-5 space-y-4">

              {/* Thong tin tuan cua ngay duoc preselect */}
              {weekStats && (
                <div className="rounded-xl bg-dental-50 border border-dental-200 px-4 py-3 text-sm space-y-1">
                  <p className="text-dental-700 font-medium text-xs uppercase tracking-wide">
                    Tuần {weekStats.fmtStart} – {weekStats.fmtEnd}
                  </p>
                  <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs">
                    <span className="text-dental-700">
                      <span className="font-medium">{weekStats.totalHours}h</span> đã đăng ký
                    </span>
                    {weekStats.approved > 0 && (
                      <span className="text-dental-600">{weekStats.approved} khung giờ đã duyệt</span>
                    )}
                    {weekStats.pending > 0 && (
                      <span className="text-amber-600">{weekStats.pending} khung giờ chờ duyệt</span>
                    )}
                    {weekStats.rejected > 0 && (
                      <span className="text-red-500">{weekStats.rejected} khung giờ bị từ chối</span>
                    )}
                  </div>
                </div>
              )}

              {/* Mini calendar chon ngay */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-neutral-700">Chọn ngày *</p>
                  <span className="text-xs text-neutral-400">{selectedDates.size} ngày</span>
                </div>

                <div className="border border-neutral-200 rounded-xl p-3 space-y-2">
                  {/* Dieu huong thang */}
                  <div className="flex items-center justify-between">
                    <button type="button" onClick={prevCalMonth} className="btn btn-secondary text-xs px-2.5 py-1">‹</button>
                    <span className="text-sm font-medium text-neutral-700">T{calMonth}/{calYear}</span>
                    <button type="button" onClick={nextCalMonth} className="btn btn-secondary text-xs px-2.5 py-1">›</button>
                  </div>

                  {/* Header thu trong tuan */}
                  <div className="grid grid-cols-7 gap-0.5">
                    {["T2","T3","T4","T5","T6","T7","CN"].map((d) => (
                      <div key={d} className="text-center text-xs text-neutral-400 py-0.5">{d}</div>
                    ))}
                  </div>

                  {/* Luoi ngay — dong bo dot mau voi calendar ngoai trang chinh */}
                  <div className="grid grid-cols-7 gap-0.5">
                    {calDays.map((day, idx) => {
                      if (!day) return <div key={idx} />;
                      const ds = toISODate(day);
                      const isPast = ds < todayStr;
                      const isSelected = selectedDates.has(ds);
                      const sessionDots = getDateSessionDots(ds);
                      const hasRejected = datesWithRejected.has(ds);
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={isPast}
                          onClick={() => toggleDate(ds)}
                          className={[
                            "relative h-9 rounded-lg text-xs transition-colors duration-100 flex flex-col items-center justify-center gap-0",
                            isPast
                              ? "text-neutral-300 cursor-not-allowed"
                              : isSelected
                              ? "bg-dental-600 text-white font-medium"
                              : isToday(ds)
                              ? "bg-dental-50 text-dental-700 border border-dental-200 hover:bg-dental-100"
                              : "text-neutral-700 hover:bg-dental-50",
                          ].join(" ")}
                        >
                          <span>{day.getDate()}</span>
                          {/* Dot mau theo buoi — giong calendar trang chinh */}
                          {sessionDots.length > 0 && (
                            <span className="flex gap-0.5 mt-0.5">
                              {sessionDots.map((sess) => (
                                <span
                                  key={sess}
                                  title={sess === "morning" ? "Buổi sáng" : sess === "afternoon" ? "Buổi chiều" : "Buổi tối"}
                                  className={[
                                    "w-1 h-1 rounded-full",
                                    isSelected ? "bg-white/80" : SESSION_COLOR[sess],
                                  ].join(" ")}
                                />
                              ))}
                            </span>
                          )}
                          {/* Dot do nho goc phai khi co slot bi tu choi */}
                          {hasRejected && !isSelected && (
                            <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-red-400" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Chu giai */}
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-neutral-400">
                  {(["morning","afternoon","evening"] as const).map((sess) => (
                    <span key={sess} className="flex items-center gap-1">
                      <span className={`w-1.5 h-1.5 rounded-full ${SESSION_COLOR[sess]} inline-block`} />
                      {sess === "morning" ? "Sáng" : sess === "afternoon" ? "Chiều" : "Tối"}
                    </span>
                  ))}
                  <span className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-400 inline-block" />
                    Có slot bị từ chối
                  </span>
                </div>

                {hasDateWithSchedule && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">
                    Một số ngày đã có lịch. Slot trùng giờ sẽ tự bỏ qua, slot mới sẽ được thêm bình thường.
                  </div>
                )}
              </div>
            </div>

            {/* COT PHAI: Thiet lap dich vu + phong + grid slot theo ca */}
            <div className="p-5 space-y-5">

              {/* Chon dich vu va phong */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-600">Dịch vụ *</label>
                  <select
                    className="form-input w-full"
                    value={serviceId}
                    onChange={(e) => setServiceId(Number(e.target.value))}
                  >
                    <option value="">-- Chọn dịch vụ --</option>
                    {services.map((s) => (
                      <option key={s.serviceId} value={s.serviceId}>{s.serviceName}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-600">Phòng khám *</label>
                  <select
                    className="form-input w-full"
                    value={roomId}
                    onChange={(e) => setRoomId(e.target.value)}
                  >
                    <option value="">-- Chọn phòng khám --</option>
                    {rooms.map((r) => (
                      <option key={r.roomId} value={r.roomId}>{r.roomName} — {r.departmentName}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Grid slot theo tung ca buoi */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-neutral-700">Chọn khung giờ *</p>
                  <span className="text-xs text-neutral-400">{selectedSlots.size} khung đã chọn</span>
                </div>

                <div className="space-y-4 pt-1">
                  {sessions.map((session) => {
                    const sessionSlots = SLOT_TEMPLATES.filter((t) => t.session === session);
                    const allInSession = sessionSlots.every((t) => selectedSlots.has(t.startTime));
                    const selectedInSession = sessionSlots.filter((t) => selectedSlots.has(t.startTime)).length;

                    return (
                      <div key={session} className="rounded-xl border border-neutral-200 p-3 space-y-3">
                        {/* Header ca buoi: ten ca + so BN + nut chon tat ca */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className={`w-2.5 h-2.5 rounded-full ${SESSION_COLOR[session]} shrink-0`} />
                            <span className="text-xs font-medium text-neutral-700">{SESSION_LABEL[session]}</span>
                            {selectedInSession > 0 && (
                              <span className="text-xs text-neutral-400">
                                ({selectedInSession}/{sessionSlots.length} khung)
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleSession(session)}
                            className={[
                              "text-xs px-3 py-1 rounded-lg border transition-colors shrink-0",
                              allInSession
                                ? "border-dental-400 text-dental-600 bg-dental-50 hover:bg-dental-100"
                                : "border-neutral-200 text-neutral-500 hover:border-neutral-300",
                            ].join(" ")}
                          >
                            {allInSession ? "Bỏ cả ca" : "Chọn cả ca"}
                          </button>
                        </div>

                        {/* Grid chip slot — chieu cao co dinh, khong nhan layout khi chon */}
                        <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5">
                          {sessionSlots.map((tmpl) => {
                            const isChosen = selectedSlots.has(tmpl.startTime);
                            return (
                              <button
                                key={tmpl.startTime}
                                type="button"
                                onClick={() => toggleSlot(tmpl.startTime)}
                                className={[
                                  "rounded-xl border px-1 py-2 text-xs transition-colors duration-100 text-center leading-tight",
                                  isChosen
                                    ? SESSION_CHIP_SELECTED[session]
                                    : "border-neutral-200 text-neutral-500 hover:border-neutral-300 hover:bg-neutral-50",
                                ].join(" ")}
                              >
                                <span className="font-medium block">{tmpl.startTime}</span>
                                <span className="text-xs opacity-70">{tmpl.endTime}</span>
                              </button>
                            );
                          })}
                        </div>

                        {/* Input so BN cho ca buoi — chi hien khi da chon it nhat 1 slot trong ca */}
                        {selectedInSession > 0 && (
                          <div className="flex items-center gap-2 pt-1 border-t border-neutral-100">
                            <span className="text-xs text-neutral-500 shrink-0">Số bệnh nhân mỗi khung giờ:</span>
                            <input
                              type="number"
                              min={1}
                              max={20}
                              value={sessionMaxSlots[session]}
                              onChange={(e) => updateSessionMaxSlots(session, Number(e.target.value))}
                              className="form-input py-1 px-2 text-sm w-20 text-center"
                            />
                            <span className="text-xs text-neutral-400">BN tối đa</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Tom tat so slot se duoc tao */}
              {selectedDates.size > 0 && selectedSlots.size > 0 && (
                <div className="rounded-xl bg-dental-50 border border-dental-200 px-4 py-3 text-sm text-dental-700">
                  Sẽ tạo tối đa{" "}
                  <span className="font-medium">{totalSlots} khung giờ</span>
                  {" "}({selectedDates.size} ngày × {selectedSlots.size} khung giờ).
                  Slot trùng sẽ tự bỏ qua, lịch mới cần Admin phê duyệt.
                </div>
              )}
            </div>

          </div>{/* end grid 2 cot */}
        </div>{/* end body scroll */}

        {/* Footer co dinh */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-neutral-100 shrink-0">
          <div className="text-xs text-neutral-400">
            {selectedDates.size > 0 || selectedSlots.size > 0 ? (
              <span>
                {selectedDates.size} ngày · {selectedSlots.size} khung giờ
                {totalSlots > 0 && ` · tối đa ${totalSlots} slot`}
              </span>
            ) : (
              "Chưa chọn ngày và khung giờ"
            )}
          </div>
          <div className="flex gap-2">
            <button className="btn btn-secondary" onClick={onClose} disabled={submitting}>Huỷ</button>
            <button className="btn btn-primary" onClick={handleSubmit} disabled={submitting}>
              {submitting ? "Đang tạo..." : "Đăng ký lịch"}
            </button>
          </div>
        </div>

      </div>{/* end card */}
    </div>
  );
}
