import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Clock3, RefreshCw } from "lucide-react";
import {
  acknowledgeReceptionistAvailabilitySignal,
  getReceptionistAvailabilitySignals,
  getReceptionistQueue,
} from "../../../api/queueApi";
import type { DoctorAvailabilitySignal, QueueEntrySummary } from "../../../types/queue";
import { getCommandErrorMessage, getErrorMessage } from "../../../utils/errorUtils";
import ReceptionistAvailabilitySignals from "../ReceptionistAvailabilitySignals";
import ReceptionistQueueBoard from "../ReceptionistQueueBoard";
import { todayIso } from "./checkInPageUtils";
import { useSseStream } from "../../../hooks/useSseStream";

// Dùng chung hàng chờ cho lễ tân và quản trị, chỉ quản trị thấy các ca đang khám.
export default function CheckInQueueView({ adminMode = false }: { adminMode?: boolean }) {
  const [date, setDate] = useState(todayIso);
  const [entries, setEntries] = useState<QueueEntrySummary[]>([]);
  const [calledPatients, setCalledPatients] = useState<QueueEntrySummary[]>([]);
  const [queueLoading, setQueueLoading] = useState(true);
  const [queueError, setQueueError] = useState<string | null>(null);
  const [signals, setSignals] = useState<DoctorAvailabilitySignal[]>([]);
  const [signalsLoading, setSignalsLoading] = useState(true);
  const [signalsError, setSignalsError] = useState<string | null>(null);
  const [acknowledgingSignalId, setAcknowledgingSignalId] = useState<string | null>(null);
  const viewingToday = date === todayIso();
  const queueRequestVersion = useRef(0);
  const signalsRequestVersion = useRef(0);

  // Làm mới hàng chờ theo ngày đang xem, giữ dữ liệu cũ khi SSE báo thay đổi.
  const fetchQueue = useCallback(async (silent = false) => {
    const version = ++queueRequestVersion.current;
    if (!silent) setQueueLoading(true);
    try {
      const response = await getReceptionistQueue({ date });
      if (version !== queueRequestVersion.current) return;
      setEntries(response.data.data.entries);
      setCalledPatients(response.data.data.calledPatients ?? []);
      setQueueError(null);
    } catch (error) {
      if (version === queueRequestVersion.current) setQueueError(getErrorMessage(error, "Không thể tải hàng chờ"));
    } finally {
      if (version === queueRequestVersion.current) setQueueLoading(false);
    }
  }, [date]);

  // Tải tín hiệu độc lập với hàng chờ để từng khu vực có trạng thái lỗi riêng.
  const fetchSignals = useCallback(async (silent = false) => {
    const version = ++signalsRequestVersion.current;
    if (!silent) setSignalsLoading(true);
    try {
      const response = await getReceptionistAvailabilitySignals();
      if (version !== signalsRequestVersion.current) return;
      setSignals(response.data.data ?? []);
      setSignalsError(null);
    } catch (error) {
      if (version === signalsRequestVersion.current) setSignalsError(getErrorMessage(error, "Không thể tải tín hiệu tiếp nhận"));
    } finally {
      if (version === signalsRequestVersion.current) setSignalsLoading(false);
    }
  }, []);

  // Event và reconnect đọc lại đúng nguồn hàng đợi hoặc tín hiệu tiếp nhận.
  useSseStream({
    onEvent: (event) => {
      if (event.type === "AVAILABILITY_SIGNAL_CHANGED") {
        void fetchSignals(true);
      } else if (event.type === "PATIENT_CALLED" || event.type === "BOOKING_CANCELLED") {
        void fetchQueue(true);
      }
    },
    onFirstOpen: () => { void fetchQueue(true); void fetchSignals(true); },
    onReconnect: () => { void fetchQueue(true); void fetchSignals(true); },
  });

  useEffect(() => {
    fetchQueue();
    return () => { queueRequestVersion.current++; signalsRequestVersion.current++; };
  }, [fetchQueue]);

  useEffect(() => {
    fetchSignals();
  }, [fetchSignals]);

  // Khi quay lại tab, đọc lại hàng chờ để đồng bộ những thay đổi lúc tab không hoạt động.
  useEffect(() => {
    const refreshQueue = () => {
      if (document.visibilityState === "visible") fetchQueue(true);
    };
    document.addEventListener("visibilitychange", refreshQueue);
    return () => {
      document.removeEventListener("visibilitychange", refreshQueue);
    };
  }, [fetchQueue]);

  useEffect(() => {
    const refreshSignals = () => {
      if (document.visibilityState === "visible") fetchSignals(true);
    };
    document.addEventListener("visibilitychange", refreshSignals);
    return () => {
      document.removeEventListener("visibilitychange", refreshSignals);
    };
  }, [fetchSignals]);

  // Hạ đúng signalId đã được sắp xếp và tải lại nếu bác sĩ vừa cập nhật tín hiệu.
  const handleAcknowledgeSignal = async (signalId: string) => {
    setAcknowledgingSignalId(signalId);
    try {
      await acknowledgeReceptionistAvailabilitySignal(signalId);
      signalsRequestVersion.current++;
      setSignals((current) => current.filter((signal) => signal.signalId !== signalId));
      toast.success("Đã hạ thông báo tiếp nhận của bác sĩ.");
    } catch (error) {
      toast.error(getCommandErrorMessage(error, "Tín hiệu đã thay đổi, vui lòng kiểm tra lại"));
      await fetchSignals(true);
    } finally {
      setAcknowledgingSignalId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-medium text-neutral-900">Bệnh nhân đang chờ</h2>
          <p className="mt-1 text-sm text-neutral-500">Xem hàng chờ theo bác sĩ và sắp xếp bệnh nhân khi có tín hiệu tiếp nhận.</p>
        </div>
        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor="queue-date">Ngày xem hàng chờ</label>
          <input id="queue-date" className="form-input w-auto" type="date" value={date} onChange={(event) => { setEntries([]); setCalledPatients([]); setQueueError(null); setQueueLoading(true); setDate(event.target.value); }} />
          <button type="button" className="btn btn-secondary" disabled={queueLoading || signalsLoading} onClick={() => { fetchQueue(); fetchSignals(); }}>
            <RefreshCw size={16} /> Làm mới
          </button>
        </div>
      </div>

      {adminMode && (
        <section className="card p-4" aria-label="Theo dõi ca đang khám">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-medium text-neutral-900">
                <Clock3 size={16} className="text-dental-600" />
                {date < todayIso() ? "Ca chưa hoàn tất của ngày xem" : "Ca đang khám cần theo dõi"}
              </h3>
              <p className="mt-1 text-xs text-neutral-500">Danh sách cập nhật cùng hàng chờ, quản trị chỉ theo dõi và phối hợp với bác sĩ.</p>
            </div>
            <span className="badge badge-info">{calledPatients.length} ca</span>
          </div>
          {queueError && calledPatients.length > 0 && (
            <p className="mt-2 text-xs text-red-700">Chưa thể cập nhật danh sách. Đang hiển thị dữ liệu tải lần trước.</p>
          )}
          {queueError && calledPatients.length === 0 ? (
            <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-3 text-sm text-red-700">
              Không thể tải danh sách ca đang khám.
              <button type="button" className="ml-2 font-medium underline" disabled={queueLoading} onClick={() => fetchQueue()}>Thử lại</button>
            </div>
          ) : queueLoading && calledPatients.length === 0 ? (
            <div className="mt-3 h-16 animate-pulse rounded-xl bg-surface-subtle" />
          ) : calledPatients.length === 0 ? (
            <p className="mt-3 rounded-xl border border-neutral-200 bg-surface-subtle px-3 py-3 text-sm text-neutral-600">
              Không có ca đang khám trong ngày đã chọn.
            </p>
          ) : (
            <div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
              {calledPatients.map((entry) => (
                <div key={entry.queueEntryId} className="rounded-xl border border-neutral-200 bg-surface-subtle px-3 py-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 truncate text-sm font-medium text-neutral-900" title={entry.patientName}>{entry.patientName}</p>
                    <span className={date < todayIso() ? "badge badge-warning shrink-0" : "badge badge-info shrink-0"}>
                      {date < todayIso() ? "Chưa hoàn tất" : "Đang khám"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-neutral-700">{entry.doctorName} · {entry.roomName?.trim() || "Lịch khám chưa có phòng"}</p>
                  <p className="mt-1 text-xs text-neutral-500">
                    {entry.bookingCode}{entry.calledAt ? ` · Tiếp nhận lúc ${entry.calledAt.slice(11, 16)}` : ""}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-12">
        <div className={viewingToday ? "xl:col-span-8" : "xl:col-span-12"}>
          {queueError && entries.length === 0 ? (
            <section className="card border-red-200 p-5 text-center">
              <p className="text-sm font-medium text-red-700">Không thể tải hàng chờ</p>
              <p className="mt-1 text-xs text-neutral-500">{queueError}</p>
              <button type="button" className="btn btn-secondary mt-3" disabled={queueLoading} onClick={() => fetchQueue()}>Thử lại</button>
            </section>
          ) : (
            <ReceptionistQueueBoard
              entries={entries}
              loading={queueLoading}
              onQueueChanged={() => fetchQueue(true)}
            />
          )}
        </div>
        {viewingToday && <aside className="xl:sticky xl:top-4 xl:col-span-4">
          <ReceptionistAvailabilitySignals
            signals={signals}
            loading={signalsLoading}
            error={signalsError}
            acknowledgingSignalId={acknowledgingSignalId}
            onAcknowledge={handleAcknowledgeSignal}
            onRetry={() => fetchSignals()}
          />
        </aside>}
      </div>
    </div>
  );
}
