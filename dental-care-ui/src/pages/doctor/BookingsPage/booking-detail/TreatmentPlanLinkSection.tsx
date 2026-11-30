import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  getTreatmentPlansByProfile,
  markSessionDone,
  scheduleFollowUp,
} from "../../../../api/treatmentPlanApi";
import type {
  TreatmentPlanResponse,
  TreatmentSessionResponse,
  MarkSessionDoneRequest,
  ScheduleFollowUpRequest,
} from "../../../../types/treatmentPlan";
import { toast } from "sonner";
import useAutoLoad from "../../../../hooks/useAutoLoad";

// Khoảng cách tái khám cho dropdown — bác sĩ bắt buộc chọn, không có mặc định
const INTERVAL_OPTIONS = [
  { label: "15 ngày", value: 15 },
  { label: "30 ngày", value: 30 },
  { label: "45 ngày", value: 45 },
  { label: "60 ngày", value: 60 },
];

// Interval theo tháng cho follow-up sau buổi cuối
const FOLLOW_UP_MONTH_OPTIONS = [
  { label: "1 tháng", value: 1 },
  { label: "3 tháng", value: 3 },
  { label: "6 tháng", value: 6 },
  { label: "12 tháng", value: 12 },
];

// Tính ngày tái khám dự kiến = hôm nay + interval ngày
function calcTargetDate(intervalDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + intervalDays);
  return d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
}

// Khu vực Bước 4: xử lý tái khám giữa kỳ
function MidSessionPanel({
  plan,
  session,
  onDone,
}: {
  plan: TreatmentPlanResponse;
  session: TreatmentSessionResponse;
  onDone: () => void;
}) {
  const [actualNotes, setActualNotes] = useState("");
  const [intervalDays, setIntervalDays] = useState<number | null>(null);
  const [customInterval, setCustomInterval] = useState("");
  const [useCustom, setUseCustom] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const completedAfterThis = (plan.completedSessions ?? 0) + 1;
  const totalSessions = plan.totalSessions ?? 1;
  const isLastSession = completedAfterThis >= totalSessions;

  // Lấy giá trị interval thực tế đang chọn
  const effectiveInterval = useCustom
    ? (parseInt(customInterval, 10) || null)
    : intervalDays;

  // Ngày tái khám hiển thị tính trước cho bác sĩ xem
  const targetDateDisplay = effectiveInterval ? calcTargetDate(effectiveInterval) : null;

  const handleSubmit = async () => {
    if (!isLastSession && effectiveInterval == null) {
      toast.warning("Vui lòng chọn khoảng cách đến buổi tái khám tiếp theo.");
      return;
    }
    if (useCustom && (!customInterval || parseInt(customInterval, 10) < 1)) {
      toast.warning("Khoảng cách tái khám phải lớn hơn 0 ngày.");
      return;
    }

    const payload: MarkSessionDoneRequest = {
      actualNotes: actualNotes.trim() || undefined,
      nextSessionIntervalDays: isLastSession ? undefined : (effectiveInterval ?? undefined),
    };

    setSubmitting(true);
    try {
      await markSessionDone(plan.treatmentPlanId, session.treatmentSessionId, payload);
      toast.success(
        isLastSession
          ? "Đã hoàn thành buổi điều trị."
          : `Đã xác nhận. Ngày tái khám dự kiến: ${targetDateDisplay}.`,
      );
      onDone();
    } catch {
      toast.error("Xác nhận hoàn thành buổi khám thất bại. Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Tiêu đề buổi hiện tại */}
      <div className="flex items-center gap-3">
        <div className="bg-dental-100 text-dental-800 rounded-xl px-3 py-1 text-xs font-medium">
          Buổi {(plan.completedSessions ?? 0) + 1} / {plan.totalSessions ?? "?"}
        </div>
        <span className="text-xs text-neutral-600">{session.sessionLabel}</span>
      </div>

      {/* Ghi chú thực tế */}
      <div>
        <label className="form-label">Ghi chú thực tế sau khám (tùy chọn)</label>
        <textarea
          className="form-input"
          rows={3}
          placeholder="Ví dụ: Đã thực hiện siết dây cung số 3, bệnh nhân ổn định..."
          value={actualNotes}
          onChange={(e) => setActualNotes(e.target.value)}
        />
      </div>

      {/* Chọn khoảng cách tái khám — chỉ hiện khi không phải buổi cuối */}
      {!isLastSession && (
        <div>
          <label className="form-label">
            Khoảng cách đến buổi tái khám tiếp theo
            <span className="text-red-500 ml-0.5">*</span>
          </label>
          <div className="flex flex-wrap gap-2 mt-1">
            {INTERVAL_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`px-4 py-1.5 rounded-xl border text-xs transition-colors ${
                  !useCustom && intervalDays === opt.value
                    ? "bg-dental-600 text-white border-dental-600"
                    : "border-neutral-200 text-neutral-700 hover:border-dental-400"
                }`}
                onClick={() => {
                  setIntervalDays(opt.value);
                  setUseCustom(false);
                }}
              >
                {opt.label}
              </button>
            ))}
            <button
              type="button"
              className={`px-4 py-1.5 rounded-xl border text-xs transition-colors ${
                useCustom
                  ? "bg-dental-600 text-white border-dental-600"
                  : "border-neutral-200 text-neutral-700 hover:border-dental-400"
              }`}
              onClick={() => setUseCustom(true)}
            >
              Nhập tay
            </button>
          </div>
          {useCustom && (
            <div className="mt-2 flex items-center gap-2">
              <input
                type="number"
                min={1}
                className="form-input w-32"
                placeholder="Số ngày"
                value={customInterval}
                onChange={(e) => setCustomInterval(e.target.value)}
              />
              <span className="text-xs text-neutral-500">ngày</span>
            </div>
          )}
          {targetDateDisplay && (
            <p className="mt-1.5 text-xs text-dental-700">
              Ngày tái khám dự kiến: <span className="font-medium">{targetDateDisplay}</span>
            </p>
          )}
        </div>
      )}

      <button
        className="btn btn-primary"
        disabled={submitting}
        onClick={handleSubmit}
      >
        {submitting
          ? "Đang lưu..."
          : isLastSession
          ? "Hoàn thành buổi điều trị"
          : "Xác nhận hoàn thành buổi và hẹn tái khám"}
      </button>
    </div>
  );
}

// Khu vực Bước 4b: buổi cuối kỳ — toggle follow-up định kỳ
function LastSessionPanel({
  plan,
  session,
  onDone,
}: {
  plan: TreatmentPlanResponse;
  session: TreatmentSessionResponse;
  onDone: () => void;
}) {
  const [actualNotes, setActualNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  // Sau khi xác nhận buổi cuối — toggle follow-up
  const [enableFollowUp, setEnableFollowUp] = useState(false);
  const [followUpMonths, setFollowUpMonths] = useState<number>(6);
  const [customFollowUpMonths, setCustomFollowUpMonths] = useState("");
  const [useCustomFollowUp, setUseCustomFollowUp] = useState(false);
  const [followUpNotes, setFollowUpNotes] = useState("");
  const [schedulingFollowUp, setSchedulingFollowUp] = useState(false);

  const effectiveFollowUpMonths = useCustomFollowUp
    ? (parseInt(customFollowUpMonths, 10) || null)
    : followUpMonths;

  // Xác nhận hoàn thành buổi cuối
  const handleCompletePlan = async () => {
    const payload: MarkSessionDoneRequest = {
      actualNotes: actualNotes.trim() || undefined,
      nextSessionIntervalDays: undefined,
    };
    setSubmitting(true);
    try {
      await markSessionDone(plan.treatmentPlanId, session.treatmentSessionId, payload);
      toast.success("Đã hoàn thành kế hoạch điều trị.");
      setDone(true);
    } catch {
      toast.error("Hoàn thành buổi điều trị thất bại. Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  };

  // Gửi lịch follow-up sau khi plan đã COMPLETED lâm sàng
  const handleScheduleFollowUp = async () => {
    if (effectiveFollowUpMonths == null || effectiveFollowUpMonths < 1) {
      toast.warning("Vui lòng nhập số tháng hợp lệ.");
      return;
    }
    const payload: ScheduleFollowUpRequest = {
      followUpIntervalMonths: effectiveFollowUpMonths,
      followUpNotes: followUpNotes.trim() || undefined,
    };
    setSchedulingFollowUp(true);
    try {
      await scheduleFollowUp(plan.treatmentPlanId, payload);
      toast.success(`Đã hẹn kiểm tra định kỳ sau ${effectiveFollowUpMonths} tháng.`);
      onDone();
    } catch {
      toast.error("Hẹn kiểm tra định kỳ thất bại. Vui lòng thử lại.");
    } finally {
      setSchedulingFollowUp(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Banner buổi cuối */}
      <div className="bg-dental-50 border border-dental-200 rounded-xl px-4 py-3">
        <p className="text-xs font-medium text-dental-800">
          Đây là buổi điều trị cuối trong kế hoạch
        </p>
        <p className="text-xs text-dental-600 mt-0.5">
          Sau khi xác nhận, kế hoạch sẽ chuyển sang trạng thái hoàn thành lâm sàng.
        </p>
      </div>

      {/* Ghi chú thực tế */}
      {!done && (
        <div>
          <label className="form-label">Ghi chú thực tế sau khám (tùy chọn)</label>
          <textarea
            className="form-input"
            rows={3}
            placeholder="Ví dụ: Tháo niềng thành công, răng ổn định, hướng dẫn duy trì..."
            value={actualNotes}
            onChange={(e) => setActualNotes(e.target.value)}
          />
        </div>
      )}

      {!done ? (
        <button
          className="btn btn-primary"
          disabled={submitting}
          onClick={handleCompletePlan}
        >
          {submitting ? "Đang lưu..." : "Hoàn thành kế hoạch điều trị"}
        </button>
      ) : (
        <>
          {/* Phần toggle follow-up sau khi đã done */}
          <div className="border-t border-neutral-100 pt-4 space-y-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                role="switch"
                aria-checked={enableFollowUp}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  enableFollowUp ? "bg-dental-600" : "bg-neutral-300"
                }`}
                onClick={() => setEnableFollowUp(!enableFollowUp)}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    enableFollowUp ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
              <span className="text-sm text-neutral-700">Hẹn kiểm tra định kỳ</span>
            </div>

            {enableFollowUp && (
              <div className="space-y-3 pl-1">
                <div>
                  <label className="form-label">Kiểm tra lại sau</label>
                  <div className="flex flex-wrap gap-2 mt-1">
                    {FOLLOW_UP_MONTH_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        className={`px-4 py-1.5 rounded-xl border text-xs transition-colors ${
                          !useCustomFollowUp && followUpMonths === opt.value
                            ? "bg-dental-600 text-white border-dental-600"
                            : "border-neutral-200 text-neutral-700 hover:border-dental-400"
                        }`}
                        onClick={() => {
                          setFollowUpMonths(opt.value);
                          setUseCustomFollowUp(false);
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      className={`px-4 py-1.5 rounded-xl border text-xs transition-colors ${
                        useCustomFollowUp
                          ? "bg-dental-600 text-white border-dental-600"
                          : "border-neutral-200 text-neutral-700 hover:border-dental-400"
                      }`}
                      onClick={() => setUseCustomFollowUp(true)}
                    >
                      Nhập tay
                    </button>
                  </div>
                  {useCustomFollowUp && (
                    <div className="mt-2 flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        className="form-input w-32"
                        placeholder="Số tháng"
                        value={customFollowUpMonths}
                        onChange={(e) => setCustomFollowUpMonths(e.target.value)}
                      />
                      <span className="text-xs text-neutral-500">tháng</span>
                    </div>
                  )}
                </div>

                <div>
                  <label className="form-label">Lý do hẹn kiểm tra (tùy chọn)</label>
                  <textarea
                    className="form-input"
                    rows={2}
                    placeholder="Ví dụ: Kiểm tra tình trạng implant sau 6 tháng..."
                    value={followUpNotes}
                    onChange={(e) => setFollowUpNotes(e.target.value)}
                  />
                </div>

                <button
                  className="btn btn-primary"
                  disabled={schedulingFollowUp}
                  onClick={handleScheduleFollowUp}
                >
                  {schedulingFollowUp ? "Đang tạo lịch..." : "Xác nhận hẹn kiểm tra định kỳ"}
                </button>
              </div>
            )}

            {!enableFollowUp && (
              <button className="btn btn-secondary" onClick={onDone}>
                Hoàn tất
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// Component chính: kiểm tra plan ACTIVE của bệnh nhân, xác định session cần xử lý,
// rồi render đúng panel tương ứng (giữa kỳ hoặc buổi cuối)
export function TreatmentPlanLinkSection({
  bookingId,
  patientProfileId,
}: {
  bookingId: string;
  patientProfileId: string;
}) {
  const navigate = useNavigate();
  const [activePlan, setActivePlan] = useState<TreatmentPlanResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [finished, setFinished] = useState(false);

  // Tải kế hoạch điều trị đang thực hiện của hồ sơ bệnh nhân
  const loadPlan = useCallback(() => {
    setLoading(true);
    getTreatmentPlansByProfile(patientProfileId)
      .then((res) => {
        const plan = res.data.data.find((p) => p.status === 0) ?? null;
        setActivePlan(plan);
      })
      .catch(() => setActivePlan(null))
      .finally(() => setLoading(false));
  }, [patientProfileId]);

  useAutoLoad(loadPlan);

  // Tìm session PENDING liên kết với booking này hoặc session PENDING đầu tiên chưa gắn booking
  const sessionToProcess = activePlan?.sessions.find(
    (s) => s.bookingId === bookingId && s.status === 0,
  ) ?? activePlan?.sessions.find((s) => s.status === 0) ?? null;

  // Xác định buổi cuối: completedSessions + 1 >= totalSessions
  const isLastSession =
    activePlan != null &&
    sessionToProcess != null &&
    (activePlan.completedSessions ?? 0) + 1 >= (activePlan.totalSessions ?? 1);

  const handleDone = () => {
    setFinished(true);
    loadPlan();
  };

  return (
    <section className="card space-y-4">
      <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
        <span className="text-base font-medium text-neutral-800">
          Kế hoạch điều trị dài hạn
        </span>
        {activePlan && (
          <button
            className="text-xs text-dental-600 hover:underline"
            onClick={() => navigate(`/doctor/treatment-plans/${activePlan.treatmentPlanId}`)}
          >
            Xem đầy đủ
          </button>
        )}
      </div>

      {loading && (
        <div className="space-y-2">
          <div className="h-5 animate-pulse bg-neutral-100 rounded-xl w-48" />
          <div className="h-4 animate-pulse bg-neutral-100 rounded-xl w-64" />
        </div>
      )}

      {!loading && !activePlan && (
        <>
          <p className="text-sm text-neutral-500">
            Chưa có kế hoạch điều trị cho bệnh nhân này. Tạo kế hoạch để theo dõi từng giai đoạn và kỳ thanh toán.
          </p>
          <button
            className="btn btn-primary"
            onClick={() => navigate(`/doctor/treatment-plans/new?bookingId=${bookingId}`)}
          >
            Tạo kế hoạch điều trị
          </button>
        </>
      )}

      {!loading && activePlan && (
        <>
          {/* Tóm tắt plan */}
          <div className="space-y-1">
            <p className="text-sm font-medium text-neutral-800">{activePlan.planTitle}</p>
            <div className="flex items-center gap-3 text-xs text-neutral-500">
              <span>
                {activePlan.completedSessions ?? 0}/{activePlan.totalSessions ?? "?"} buổi hoàn thành
              </span>
              <span>
                {(activePlan.amountPaid ?? 0).toLocaleString("vi-VN")}đ
                {" / "}
                {(activePlan.totalAmount ?? 0).toLocaleString("vi-VN")}đ
              </span>
            </div>
            {/* Thanh tiến độ */}
            {activePlan.totalSessions && activePlan.totalSessions > 0 && (
              <div className="w-full bg-neutral-100 rounded-full h-1.5 mt-1">
                <div
                  className="bg-dental-500 h-1.5 rounded-full transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      ((activePlan.completedSessions ?? 0) / activePlan.totalSessions) * 100,
                    )}%`,
                  }}
                />
              </div>
            )}
          </div>

          {/* Panel xử lý buổi hiện tại — ẩn sau khi bác sĩ đã xác nhận xong */}
          {!finished && sessionToProcess && !isLastSession && (
            <div className="border-t border-neutral-100 pt-3">
              <MidSessionPanel
                plan={activePlan}
                session={sessionToProcess}
                onDone={handleDone}
              />
            </div>
          )}

          {!finished && sessionToProcess && isLastSession && (
            <div className="border-t border-neutral-100 pt-3">
              <LastSessionPanel
                plan={activePlan}
                session={sessionToProcess}
                onDone={handleDone}
              />
            </div>
          )}

          {/* Đã xử lý xong buổi hoặc không còn session PENDING */}
          {(finished || !sessionToProcess) && (
            <div className="border-t border-neutral-100 pt-3">
              <p className="text-xs text-neutral-400 italic">
                {finished
                  ? "Đã ghi nhận buổi điều trị. Thu ngân xử lý thanh toán kỳ này tại quầy."
                  : "Không có buổi điều trị nào đang chờ trong kế hoạch này."}
              </p>
            </div>
          )}
        </>
      )}
    </section>
  );
}
