import { ArrowRight, CheckCircle2, Minus, Plus, Radio, Stethoscope } from "lucide-react";
import type { BookingTaskResponse } from "../../../api/doctorBookingApi";
import type { DoctorAvailabilitySignal, QueueEntrySummary } from "../../../types/queue";
import { fmtTime } from "./bookingsUtils";
import SectionLoadError from "../../../components/ui/SectionLoadError";

interface DoctorQueueFocusProps {
  current: BookingTaskResponse | null;
  currentLoading: boolean;
  currentError: string | null;
  onCurrentRetry: () => void;
  next: QueueEntrySummary | null;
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

// Hiển thị ca đang khám và bệnh nhân kế tiếp để bác sĩ tập trung vào tác vụ quan trọng nhất.
export default function DoctorQueueFocus({
  current,
  currentLoading,
  currentError,
  onCurrentRetry,
  next,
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
  return (
    <div className="grid gap-4 lg:grid-cols-5">
      <section className={`card lg:col-span-3 p-5 ${current ? "border-dental-200 bg-dental-50/40" : "border-teal-200 bg-teal-50/40"}`}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className={`text-xs font-medium uppercase tracking-wide ${current ? "text-dental-600" : "text-teal-600"}`}>
              {current ? "Ca đang xử lý" : "Trạng thái phòng khám"}
            </p>
            {currentLoading ? (
              <div className="mt-4 h-24 animate-pulse rounded-2xl bg-neutral-100" aria-label="Đang tải ca khám" />
            ) : currentError ? (
              <div className="mt-4"><SectionLoadError message={currentError} onRetry={onCurrentRetry} /></div>
            ) : current ? (
              <>
                <div className="mt-3 flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-dental-100 text-dental-700">
                    <Stethoscope size={22} />
                  </div>
                  <div>
                    <h2 className="text-lg font-medium text-neutral-900">{current.patientName}</h2>
                    <p className="text-sm text-neutral-500">{current.serviceName} · {current.roomName ?? "Chưa xếp phòng"}</p>
                    {current.collectionFlow === "PRE_PROCEDURE" && current.paymentStatus === 1 && (
                      <p className="mt-1 text-sm font-medium text-dental-700">Đã thanh toán, chờ thực hiện thủ thuật</p>
                    )}
                  </div>
                </div>
                <button className="btn btn-primary mt-5 inline-flex items-center gap-2" onClick={() => onOpen(current.bookingId)}>
                  Tiếp tục ca đang khám <ArrowRight size={15} />
                </button>
              </>
            ) : (
              <div className="mt-4 flex items-center gap-3 rounded-2xl border border-teal-200 bg-surface-raised p-5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-100 text-teal-700"><CheckCircle2 size={19} /></span>
                <div>
                  <p className="font-medium text-neutral-700">Không có ca đang khám dở</p>
                  <p className="mt-1 text-sm text-neutral-500">Bạn có thể mở bệnh nhân trong danh sách để tiếp nhận khi họ đã vào phòng.</p>
                </div>
              </div>
            )}
          </div>
          {!currentLoading && !currentError && <span className={`badge ${current ? "badge-info" : "badge-success"}`}>{current ? "Đang xử lý" : "Sẵn sàng tiếp nhận"}</span>}
        </div>
      </section>

      <section className="card lg:col-span-2 p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-neutral-500">Báo khả năng tiếp nhận</p>
            {!queueLoading && !queueError && <p className="mt-1 text-sm text-neutral-400">{waitingCount} bệnh nhân đang chờ</p>}
          </div>
          <Radio size={19} className={availabilitySignal ? "text-teal-600" : "text-neutral-400"} />
        </div>

        <div className="mt-4 space-y-4">
          {queueLoading && <div className="h-16 animate-pulse rounded-2xl bg-neutral-100" aria-label="Đang tải hàng chờ" />}
          {queueError && !queueLoading && <SectionLoadError message={queueError} onRetry={onQueueRetry} />}
          {!queueLoading && !queueError && next && (
            <div className="flex items-center gap-3">
              <span className="flex h-11 min-w-11 items-center justify-center rounded-2xl bg-dental-100 px-3 text-sm font-medium text-dental-700">
                #{next.queueNumber ?? "Chưa có"}
              </span>
              <div className="min-w-0">
                <p className="truncate font-medium text-neutral-900">{next.patientName}</p>
                <p className="truncate text-sm text-neutral-500">
                  Tiếp theo trong hàng chờ · {fmtTime(next.appointmentTime ?? "")}
                </p>
              </div>
            </div>
          )}

          {signalLoading && <div className="h-36 animate-pulse rounded-2xl bg-neutral-100" aria-label="Đang tải khả năng tiếp nhận" />}
          {signalError && !signalLoading && <SectionLoadError message={signalError} onRetry={onSignalRetry} />}
          {!signalLoading && !signalError && <div className={`rounded-2xl border p-4 ${availabilitySignal ? "border-teal-200 bg-teal-50/50" : "border-neutral-200 bg-surface-subtle"}`}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-neutral-800">
                  {availabilitySignal ? "Đã báo lễ tân" : "Số bệnh nhân có thể nhận thêm"}
                </p>
                <p className="mt-1 text-xs text-neutral-500">
                  Không làm thay đổi trạng thái ca đang khám.
                </p>
              </div>
              {availabilitySignal && <span className="badge badge-success">Đang hiển thị</span>}
            </div>

            <div className="mt-4 flex items-center justify-center gap-3">
              <button
                type="button"
                className="btn flex h-11 w-11 items-center justify-center border-dental-300 bg-dental-50 p-0 text-dental-700 hover:bg-dental-100 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={signalSubmitting || availableSlots <= 1}
                onClick={() => onAvailableSlotsChange(Math.max(1, availableSlots - 1))}
                aria-label="Giảm số bệnh nhân có thể tiếp nhận"
              >
                <Minus size={20} strokeWidth={2.5} />
              </button>
              <span className="min-w-12 text-center text-2xl font-medium text-dental-700">{availableSlots}</span>
              <button
                type="button"
                className="btn flex h-11 w-11 items-center justify-center border-dental-300 bg-dental-50 p-0 text-dental-700 hover:bg-dental-100 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={signalSubmitting || availableSlots >= 10}
                onClick={() => onAvailableSlotsChange(Math.min(10, availableSlots + 1))}
                aria-label="Tăng số bệnh nhân có thể tiếp nhận"
              >
                <Plus size={20} strokeWidth={2.5} />
              </button>
            </div>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                className="btn btn-primary flex-1"
                disabled={signalSubmitting}
                onClick={onUpdateAvailabilitySignal}
              >
                {signalSubmitting ? "Đang cập nhật..." : availabilitySignal ? "Cập nhật lễ tân" : "Báo lễ tân"}
              </button>
              {availabilitySignal && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={signalSubmitting}
                  onClick={onClearAvailabilitySignal}
                >
                  Thu hồi
                </button>
              )}
            </div>
          </div>}
        </div>
      </section>
    </div>
  );
}
