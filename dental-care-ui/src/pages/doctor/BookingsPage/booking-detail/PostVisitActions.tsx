import { useCallback, useState } from "react";
import { ArrowLeft, CheckCircle2, Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { getDoctorQueue } from "../../../../api/queueApi";
import type { QueueListResponse } from "../../../../types/queue";
import { getErrorMessage } from "../../../../utils/errorUtils";
import useAutoLoad from "../../../../hooks/useAutoLoad";

interface PostVisitActionsProps {
  bookingStatus: number;
  scheduledDate: string;
}

// Dẫn bác sĩ sang bước kế tiếp sau khi ca hiện tại đã bàn giao hoặc hoàn tất.
export default function PostVisitActions({ bookingStatus, scheduledDate }: PostVisitActionsProps) {
  const navigate = useNavigate();
  const [queue, setQueue] = useState<QueueListResponse | null>(null);
  const [loadingQueue, setLoadingQueue] = useState(true);

  const loadNextPatient = useCallback(async () => {
    setLoadingQueue(true);
    try {
      const response = await getDoctorQueue(scheduledDate);
      setQueue(response.data.data);
    } catch (error) {
      toast.error(getErrorMessage(error, "Không thể tải bệnh nhân tiếp theo"));
    } finally {
      setLoadingQueue(false);
    }
  }, [scheduledDate]);

  useAutoLoad(loadNextPatient);

  const handedToCounter = bookingStatus === 7;
  const nextPatient = queue?.nextPatient ?? null;
  const firstWaiting = nextPatient ?? queue?.entries[0] ?? null;
  const waitingCount = queue?.entries.length ?? 0;

  return (
    <section className="card border border-teal-200 bg-teal-50/50 p-5">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-teal-100 text-teal-700">
            <CheckCircle2 size={22} />
          </span>
          <div>
            <h2 className="text-base font-medium text-neutral-900">
              {handedToCounter ? "Đã kết thúc phần khám và bàn giao quầy" : "Ca khám đã hoàn tất"}
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-neutral-600">
              {handedToCounter
                ? "Lễ tân đang xử lý hóa đơn và thanh toán. Bạn có thể về danh sách để báo số chỗ có thể tiếp nhận."
                : "Hồ sơ đã được lưu. Bạn có thể về danh sách để tiếp tục theo dõi hàng đợi."}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:min-w-[360px]">
          {!loadingQueue && firstWaiting && (
            <div className="rounded-2xl border border-teal-200 bg-surface-raised p-3">
              <div className="flex items-center gap-3">
                <span className="flex h-11 min-w-11 items-center justify-center rounded-xl bg-dental-100 px-2 text-sm font-medium text-dental-700">
                  #{firstWaiting.queueNumber}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-medium text-neutral-900">{firstWaiting.patientName}</p>
                    <span className={`badge ${firstWaiting.eligibleForService ? "badge-success" : "badge-info"}`}>
                      {/* Người đến sớm của khung sau vẫn nhận được khi còn giường trống */}
                      {firstWaiting.eligibleForService ? "Đã đến giờ hẹn" : "Đến sớm, nhận được khi còn giường"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-neutral-500">
                    Vị trí {firstWaiting.queuePosition} · Hẹn {firstWaiting.appointmentTime?.slice(0, 5) ?? "không xác định"} · {waitingCount} người đang chờ
                  </p>
                </div>
              </div>
              <p className="mt-2 text-xs text-neutral-500">Danh sách được đồng bộ từ lễ tân. Người đã rời phòng khám sẽ được lễ tân loại khỏi hàng đợi.</p>
            </div>
          )}
          <div className="flex flex-col gap-2 sm:flex-row">
            <button type="button" className="btn btn-secondary inline-flex items-center justify-center gap-2" onClick={() => navigate("/doctor/bookings")}>
              <ArrowLeft size={16} />
              Về hàng đợi
            </button>
            {loadingQueue && (
              <span className="btn btn-secondary inline-flex items-center justify-center gap-2">
                <Loader2 size={16} className="animate-spin" />
                Đang kiểm tra hàng đợi
              </span>
            )}
            {!loadingQueue && !firstWaiting && (
              <span className="rounded-xl border border-teal-200 bg-surface-raised px-4 py-2 text-sm text-neutral-600">
                Hàng đợi hiện không còn bệnh nhân
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
