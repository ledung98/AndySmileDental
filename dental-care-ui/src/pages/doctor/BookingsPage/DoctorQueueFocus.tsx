import { CheckCircle2, Minus, Plus, Radio } from "lucide-react";
import type { BookingTaskResponse } from "../../../api/doctorBookingApi";
import type { DoctorAvailabilitySignal } from "../../../types/queue";
import SectionLoadError from "../../../components/ui/SectionLoadError";

interface DoctorQueueFocusProps {
  openCases: BookingTaskResponse[];
  currentLoading: boolean;
  currentError: string | null;
  onCurrentRetry: () => void;
  waitingCount: number;
  queueLoading: boolean;
  queueError: string | null;
  onQueueRetry: () => void;
  availabilitySignal: DoctorAvailabilitySignal | null;
  signalLoading: boolean;
  signalError: string | null;
  onSignalRetry: () => void;
  availableSlots: number;
  signalSubmitting: boolean;
  onAvailableSlotsChange: (value: number) => void;
  onUpdateAvailabilitySignal: () => void;
  onClearAvailabilitySignal: () => void;
  onOpen: (bookingId: string) => void;
}

// Định dạng giờ HH:mm từ chuỗi ISO LocalDateTime
const fmtClock = (iso?: string | null) => (iso ? iso.slice(11, 16) : "");

// Nhãn ngắn cho từng ca đang mở, chữ trung tính vì bệnh nhân có thể nhìn thấy màn hình
function caseState(task: BookingTaskResponse): { label: string; className: string } {
  if (task.bookingStatus === 7) return { label: "Đang ở quầy", className: "badge-warning" };
  if (task.collectionFlow === "PRE_PROCEDURE" && task.paymentStatus === 1) {
    return { label: "Đã thanh toán", className: "badge-success" };
  }
  return { label: "Đang khám", className: "badge-info" };
}

// Khối đầu trang Hàng đợi: mọi ca đang mở (khám song song) và thẻ báo lễ tân còn giường.
export default function DoctorQueueFocus({
  openCases,
  currentLoading,
  currentError,
  onCurrentRetry,
  waitingCount,
  queueLoading,
  queueError,
  onQueueRetry,
  availabilitySignal,
  signalLoading,
  signalError,
  onSignalRetry,
  availableSlots,
  signalSubmitting,
  onAvailableSlotsChange,
  onUpdateAvailabilitySignal,
  onClearAvailabilitySignal,
  onOpen,
}: DoctorQueueFocusProps) {
  const acknowledged = Boolean(availabilitySignal?.acknowledgedAt);
  const pending = Boolean(availabilitySignal) && !acknowledged;

  return (
    <div className="grid gap-4 lg:grid-cols-5">
      <section className="card lg:col-span-3 p-5" aria-labelledby="open-cases-title">
        <div className="flex items-baseline justify-between gap-3 flex-wrap">
          <h2 id="open-cases-title" className="text-base font-medium text-neutral-900">
            Đang khám {!currentLoading && !currentError && <span className="text-neutral-500">({openCases.length})</span>}
          </h2>
          <p className="text-xs text-neutral-500">Bấm Tiếp nhận khi bắt đầu làm với từng người.</p>
        </div>
        {currentLoading ? (
          <div className="mt-4 h-24 animate-pulse rounded-2xl bg-neutral-100" aria-label="Đang tải ca khám" />
        ) : currentError ? (
          <div className="mt-4"><SectionLoadError message={currentError} onRetry={onCurrentRetry} /></div>
        ) : openCases.length === 0 ? (
          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-neutral-200 bg-surface-subtle p-4">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-dental-100 text-dental-700"><CheckCircle2 size={19} /></span>
            <div>
              <p className="font-medium text-neutral-700">Chưa có ca nào đang khám</p>
              <p className="mt-1 text-sm text-neutral-500">Bệnh nhân đã vào phòng chờ có nút Tiếp nhận trong danh sách bên dưới.</p>
            </div>
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-neutral-100">
            {openCases.map((task) => {
              const state = caseState(task);
              return (
                <li key={task.bookingId} className="flex items-center gap-3 py-3">
                  <span className="flex h-10 min-w-10 items-center justify-center rounded-xl bg-dental-100 px-2 text-sm font-medium text-dental-700">
                    {task.queueNumber != null ? `Số ${task.queueNumber}` : "·"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-neutral-900">
                      {task.patientName}
                      {task.allergyNote && <span className="badge badge-danger ml-2 align-middle">Dị ứng</span>}
                    </p>
                    <p className="truncate text-sm text-neutral-500">{task.serviceName}</p>
                  </div>
                  <span className={`badge ${state.className} shrink-0`}>{state.label}</span>
                  <button type="button" className="btn btn-secondary shrink-0" onClick={() => onOpen(task.bookingId)}>
                    Mở
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="card lg:col-span-2 p-5" aria-labelledby="signal-title">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="signal-title" className="text-base font-medium text-neutral-900">Báo lễ tân còn giường</h2>
            <p className="mt-1 text-xs text-neutral-500">Dùng khi còn giường trống trước giờ khung sau, để lễ tân dắt người đã check-in sớm vào.</p>
          </div>
          <Radio size={19} className={availabilitySignal ? "text-dental-600" : "text-neutral-400"} aria-hidden="true" />
        </div>

        <div className="mt-4 space-y-4">
          {queueLoading && <div className="h-6 animate-pulse rounded-xl bg-neutral-100" aria-label="Đang tải hàng chờ" />}
          {queueError && !queueLoading && <SectionLoadError message={queueError} onRetry={onQueueRetry} />}
          {!queueLoading && !queueError && (
            <p className="text-sm text-neutral-600">{waitingCount} bệnh nhân đã check-in đang chờ</p>
          )}

          {signalLoading && <div className="h-36 animate-pulse rounded-2xl bg-neutral-100" aria-label="Đang tải tín hiệu" />}
          {signalError && !signalLoading && <SectionLoadError message={signalError} onRetry={onSignalRetry} />}
          {!signalLoading && !signalError && <>
            <div
              aria-live="polite"
              className={`rounded-2xl border p-4 ${acknowledged ? "border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-800/30"
                : pending ? "border-dental-200 bg-dental-50 dark:border-dental-800 dark:bg-dental-900/40"
                  : "border-neutral-200 bg-surface-subtle"}`}
            >
              <p className="text-sm font-medium text-neutral-800">
                {acknowledged ? "Lễ tân đã xác nhận, đang dắt bệnh nhân vào"
                  : pending ? `Đã báo còn ${availabilitySignal?.availableSlots} giường, chờ lễ tân`
                    : "Chưa báo lễ tân"}
              </p>
              <p className="mt-1 text-xs text-neutral-500">
                {acknowledged
                  ? `${availabilitySignal?.acknowledgedByName ?? "Lễ tân"} xác nhận lúc ${fmtClock(availabilitySignal?.acknowledgedAt)}. Khi lại có giường trống, báo lại.`
                  : pending ? `Báo lúc ${fmtClock(availabilitySignal?.updatedAt)}.`
                    : "Chọn số giường trống rồi báo, lễ tân sẽ thấy ngay."}
              </p>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-neutral-700" id="free-beds-label">Số giường trống</span>
              <div className="flex items-center gap-3" role="group" aria-labelledby="free-beds-label">
                <button
                  type="button"
                  className="btn flex h-11 w-11 items-center justify-center border-dental-300 bg-dental-50 p-0 text-dental-700 hover:bg-dental-100 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={signalSubmitting || availableSlots <= 1}
                  onClick={() => onAvailableSlotsChange(Math.max(1, availableSlots - 1))}
                  aria-label="Giảm một giường"
                >
                  <Minus size={20} strokeWidth={2.5} />
                </button>
                <span className="min-w-8 text-center text-2xl font-medium text-dental-700">{availableSlots}</span>
                <button
                  type="button"
                  className="btn flex h-11 w-11 items-center justify-center border-dental-300 bg-dental-50 p-0 text-dental-700 hover:bg-dental-100 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={signalSubmitting || availableSlots >= 10}
                  onClick={() => onAvailableSlotsChange(Math.min(10, availableSlots + 1))}
                  aria-label="Tăng một giường"
                >
                  <Plus size={20} strokeWidth={2.5} />
                </button>
              </div>
            </div>

            <div className="flex gap-2">
              <button type="button" className="btn btn-primary flex-1" disabled={signalSubmitting} onClick={onUpdateAvailabilitySignal}>
                {signalSubmitting ? "Đang gửi..." : pending ? "Cập nhật số giường" : "Báo lễ tân"}
              </button>
              {pending && (
                <button type="button" className="btn btn-secondary" disabled={signalSubmitting} onClick={onClearAvailabilitySignal}>
                  Thu hồi
                </button>
              )}
            </div>
          </>}
        </div>
      </section>
    </div>
  );
}
