import { Radio, RefreshCw, UsersRound } from "lucide-react";
import type { DoctorAvailabilitySignal } from "../../types/queue";
import { formatDoctorName } from "../../utils/formatUtils";

interface ReceptionistAvailabilitySignalsProps {
  signals: DoctorAvailabilitySignal[];
  loading: boolean;
  error: string | null;
  acknowledgingSignalId: string | null;
  onAcknowledge: (signalId: string) => void;
  onRetry: () => void;
}

const formatUpdatedAt = (value: string): string =>
  new Date(value).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });

// Hiển thị các tín hiệu tạm để lễ tân biết bác sĩ nào có thể tiếp nhận thêm bệnh nhân.
export default function ReceptionistAvailabilitySignals({
  signals,
  loading,
  error,
  acknowledgingSignalId,
  onAcknowledge,
  onRetry,
}: ReceptionistAvailabilitySignalsProps) {
  return (
    <section className="card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-medium text-neutral-900">
            <Radio size={17} className="text-teal-600" />
            Bác sĩ có thể tiếp nhận thêm
          </h2>
          <p className="mt-1 text-xs text-neutral-500">Tự động cập nhật trong tối đa 10 giây.</p>
        </div>
        <span className="badge badge-success">{signals.length} tín hiệu</span>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <p>{error}</p>
          <button type="button" className="btn btn-secondary btn-sm mt-2 inline-flex items-center gap-1.5" onClick={onRetry} disabled={loading}>
            <RefreshCw size={13} /> {loading ? "Đang tải..." : "Thử lại"}
          </button>
        </div>
      )}

      {!error && loading && signals.length === 0 && (
        <div className="mt-4 space-y-2">
          {[0, 1].map((item) => <div key={item} className="h-28 animate-pulse rounded-2xl bg-surface-subtle" />)}
        </div>
      )}

      {!error && !loading && signals.length === 0 && (
        <div className="mt-4 rounded-2xl border border-dashed border-neutral-200 bg-surface-subtle px-4 py-6 text-center">
          <UsersRound size={20} className="mx-auto text-neutral-400" />
          <p className="mt-2 text-sm font-medium text-neutral-700">Chưa có bác sĩ báo thêm chỗ trống</p>
          <p className="mt-1 text-xs text-neutral-500">Tín hiệu mới sẽ xuất hiện tại đây.</p>
        </div>
      )}

      {signals.length > 0 && (
        <div className="mt-4 space-y-3">
          {signals.map((signal) => (
            <article key={signal.signalId} className="rounded-2xl border border-teal-200 bg-teal-50/40 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-neutral-900">{formatDoctorName(signal.doctorName)}</p>
                  <p className="mt-1 text-xs text-neutral-500">
                    {signal.roomName ?? "Liên hệ bác sĩ để xác nhận phòng"}
                  </p>
                </div>
                <span className="badge badge-success shrink-0">{signal.availableSlots} chỗ</span>
              </div>
              <p className="mt-3 text-sm text-neutral-700">
                Có thể tiếp nhận thêm <span className="font-medium">{signal.availableSlots} bệnh nhân</span>
              </p>
              <p className="mt-1 text-xs text-neutral-400">Cập nhật lúc {formatUpdatedAt(signal.updatedAt)}</p>
              <button
                type="button"
                className="btn btn-primary mt-3 w-full"
                disabled={acknowledgingSignalId === signal.signalId}
                onClick={() => onAcknowledge(signal.signalId)}
              >
                {acknowledgingSignalId === signal.signalId ? "Đang xác nhận..." : "Đã sắp xếp đủ"}
              </button>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
