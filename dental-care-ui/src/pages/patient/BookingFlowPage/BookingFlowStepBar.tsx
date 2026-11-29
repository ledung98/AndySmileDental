import { Check } from "lucide-react";

// Thanh tiến độ 4 bước đặt lịch
// current: bước đang active (0-3)
// Cải tiến: connector flex-1 tự co giãn (không vỡ mobile), ring animation cho active,
// label chỉ hiện đủ trên desktop — mobile chỉ hiện label bước đang active
interface StepBarProps {
  current: number;
  // Bấm vào bước đã xong để quay lại bước đó
  onStepClick?: (step: number) => void;
}

export default function BookingFlowStepBar({ current, onStepClick }: StepBarProps) {
  const steps = ["Dịch vụ", "Bác sĩ và ngày", "Khung giờ", "Xác nhận"];

  return (
    <ol className="flex items-center w-full list-none m-0 p-0" aria-label="Các bước đặt lịch">
      {steps.map((label, i) => {
        const done = i < current;
        const active = i === current;

        return (
          <li
            key={i}
            className="flex items-center flex-1 last:flex-none"
            aria-current={active ? "step" : undefined}
          >
            {/* Vòng tròn bước: bước đã xong là nút bấm để quay lại */}
            <button
              type="button"
              disabled={!done || !onStepClick}
              onClick={() => onStepClick?.(i)}
              aria-label={done ? `Quay lại bước ${label}` : undefined}
              className="flex flex-col items-center shrink-0 bg-transparent border-0 p-0 enabled:cursor-pointer disabled:cursor-default group"
            >
              <span
                className={[
                  "w-9 h-9 rounded-full flex items-center justify-center text-sm font-medium border-2 transition-all duration-300",
                  done
                    ? "bg-dental-600 border-dental-600 text-white"
                    : active
                    ? "border-dental-500 text-dental-600 bg-white ring-4 ring-dental-100"
                    : "border-neutral-300 text-neutral-500 bg-white",
                ].join(" ")}
              >
                {done ? <Check size={15} strokeWidth={2.5} aria-hidden="true" /> : i + 1}
              </span>

              {/* Label: desktop hiện tất cả, mobile chỉ hiện bước active; bước ẩn vẫn đọc được bằng trình đọc màn hình */}
              <span
                className={[
                  "text-xs mt-1.5 font-medium whitespace-nowrap transition-colors duration-200",
                  active
                    ? "text-dental-600 block"
                    : done
                    ? "text-dental-600 sr-only sm:not-sr-only sm:block"
                    : "text-neutral-500 sr-only sm:not-sr-only sm:block",
                ].join(" ")}
              >
                {label}
              </span>

              {/* Mobile: chỉ hiện "Đang chọn" dưới bước active */}
              {active && (
                <span className="text-[10px] text-dental-400 font-medium mt-0.5 sm:hidden">
                  Đang chọn
                </span>
              )}
            </button>

            {/* Connector line: flex-1 tự co giãn, không hardcode w-14 */}
            {i < steps.length - 1 && (
              <div className="flex-1 h-0.5 mx-2 mb-6 relative bg-neutral-200 overflow-hidden rounded-full">
                <div
                  className="absolute inset-y-0 left-0 bg-dental-500 transition-all duration-500 rounded-full"
                  style={{ width: done ? "100%" : "0%" }}
                />
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

// Skeleton card dùng ở bước 1, 2, 3 khi đang tải danh sách dịch vụ/bác sĩ/slot
export function BookingFlowCardSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card animate-pulse space-y-3 p-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-neutral-100 shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 bg-neutral-100 rounded w-3/4" />
              <div className="h-3 bg-neutral-100 rounded w-1/2" />
            </div>
          </div>
          <div className="h-px bg-neutral-100" />
          <div className="flex justify-between">
            <div className="h-3 bg-neutral-100 rounded w-1/4" />
            <div className="h-3 bg-neutral-100 rounded w-1/5" />
          </div>
        </div>
      ))}
    </div>
  );
}
