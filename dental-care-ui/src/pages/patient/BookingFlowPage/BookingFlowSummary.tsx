import type { AvailableSlotItem, DentalServiceItem } from "../../../api/bookingPublicApi";
import { fmtLongDate, fmtTimeRange } from "./bookingFlowDates";
import { fmtPrice } from "./bookingFlowConstants";

interface SummaryProps {
  service: DentalServiceItem | null;
  doctorName: string | null;
  workDate: string | null;
  slot: AvailableSlotItem | null;
  // Bấm "Đổi" thì về đúng bước, các lựa chọn khác giữ nguyên
  onEdit: (step: number) => void;
  conflict?: boolean;
}

interface Row {
  k: string;
  v: string;
  step?: number;
  warn?: boolean;
}

// Cột "Lựa chọn của bạn" ở máy tính (canvas, cột phải 340px): luôn thấy mình đã chọn gì, sửa từng mục
export default function BookingFlowSummary({ service, doctorName, workDate, slot, onEdit, conflict }: SummaryProps) {
  const rows: Row[] = [];
  if (service) {
    rows.push({
      k: "Dịch vụ",
      v: service.serviceName + (service.durationMinutes ? ` · ${service.durationMinutes} phút` : ""),
      step: 0,
    });
  }
  if (doctorName) rows.push({ k: "Bác sĩ", v: slot?.doctorName && doctorName === "Bất kỳ bác sĩ" ? slot.doctorName : doctorName, step: 1 });
  if (workDate && (doctorName || slot)) rows.push({ k: "Ngày", v: fmtLongDate(slot?.workDate ?? workDate), step: 2 });
  if (slot) {
    rows.push({
      k: "Giờ",
      v: conflict
        ? `${slot.startTime.slice(0, 5)} (vừa hết chỗ)`
        : fmtTimeRange(slot.startTime, slot.endTime, service?.durationMinutes),
      step: 2,
      warn: conflict,
    });
    if (slot.roomName) rows.push({ k: "Phòng", v: slot.roomName });
  }

  return (
    <aside aria-label="Lựa chọn của bạn" className="card rounded-2xl p-5 space-y-4">
      <h2 className="text-sm font-medium text-ink">Lựa chọn của bạn</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">Chọn dịch vụ để bắt đầu.</p>
      ) : (
        <dl className="space-y-3">
          {rows.map((r) => (
            <div key={r.k} className="flex items-start gap-3">
              <dt className="w-16 shrink-0 text-xs text-muted pt-0.5">{r.k}</dt>
              <dd className={`flex-1 min-w-0 text-sm ${r.warn ? "text-warning" : "text-ink"}`}>
                {r.v}
              </dd>
              {r.step !== undefined && (
                <button
                  type="button"
                  className="text-xs text-brand hover:underline shrink-0 min-h-6"
                  onClick={() => onEdit(r.step!)}
                  aria-label={`Đổi ${r.k.toLowerCase()}`}
                >
                  Đổi
                </button>
              )}
            </div>
          ))}
        </dl>
      )}
      {service && (
        <div className="pt-3 border-t border-dashed border-line flex items-center justify-between">
          <span className="text-xs text-muted">Chi phí dự kiến</span>
          <span className="text-base font-semibold text-brand tabular-nums">
            {fmtPrice(service.price)}
          </span>
        </div>
      )}
    </aside>
  );
}
