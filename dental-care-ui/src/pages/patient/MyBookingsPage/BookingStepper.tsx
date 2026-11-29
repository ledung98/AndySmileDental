import { CheckCircle2, CircleDot, Loader2 } from "lucide-react";

// Stepper tracking 5 bước trạng thái booking hiển thị cho bệnh nhân.
// Mapping này tuân theo quy tắc Patient Workflow trong extended-rules.md.
// WAITING_PAYMENT có ordinal=7 > DONE=4 nên không dùng >= được, phải dùng danh sách cụ thể.
// Bước 2 "Đến phòng khám" chỉ sáng từ CHECKED_IN(2) trở lên, không sáng khi BOOKED(1).
const STEPS: { label: string; statuses: number[] }[] = [
  { label: "Đã đặt lịch",      statuses: [1, 2, 3, 4, 7] },
  { label: "Đến phòng khám",   statuses: [2, 3, 4, 7] },
  { label: "Đang khám",        statuses: [3, 4, 7] },
  { label: "Chờ thanh toán",   statuses: [4, 7] },
  { label: "Hoàn thành",       statuses: [4] },
];

interface BookingStepperProps {
  status: number;
}

export default function BookingStepper({ status }: BookingStepperProps) {
  // Huỷ, không đến, chờ chọn giờ tái khám (8) không hiện tiến trình
  if (status === 5 || status === 6 || status === 8) return null;

  // Tìm bước đang active: bước cao nhất mà status hiện tại thuộc danh sách của nó
  let activeStep = -1;
  for (let i = STEPS.length - 1; i >= 0; i--) {
    if (STEPS[i].statuses.includes(status)) {
      activeStep = i;
      break;
    }
  }

  const currentStep  = activeStep + 1;
  const currentLabel = activeStep >= 0 ? STEPS[activeStep].label : "Chờ xác nhận";

  return (
    <div className="pt-1">
      {/* Mobile: progress bar tuyến tính — stepper ngang vỡ layout dưới 640px */}
      <div className="block sm:hidden">
        <div className="flex justify-between mb-1.5">
          <span className="text-xs text-neutral-500">Tiến trình</span>
          <span className="text-xs text-dental-600 font-medium">
            {currentStep > 0 ? `Bước ${currentStep}/5: ${currentLabel}` : currentLabel}
          </span>
        </div>
        <div className="w-full bg-neutral-100 h-1.5 rounded-full">
          <div
            className="bg-dental-500 h-full rounded-full transition-all"
            style={{ width: `${(currentStep / 5) * 100}%` }}
          />
        </div>
      </div>

      {/* Desktop: stepper ngang đầy đủ */}
      <div className="hidden sm:flex items-center gap-0">
        {STEPS.map((step, idx) => {
          const isDone    = idx < activeStep;
          const isActive  = idx === activeStep;
          const isPending = idx > activeStep;

          return (
            <div
              key={step.label}
              className="flex items-center"
              style={{ flex: idx < STEPS.length - 1 ? "1" : "none" }}
            >
              <div className="flex flex-col items-center gap-1 shrink-0">
                <div
                  className={[
                    "w-6 h-6 rounded-full flex items-center justify-center transition-colors",
                    isDone    ? "bg-dental-500"      : "",
                    isActive  ? "bg-dental-600"      : "",
                    isPending ? "bg-neutral-100"     : "",
                  ].join(" ")}
                >
                  {isDone   && <CheckCircle2 size={14} className="text-white" />}
                  {isActive && (
                    status === 3
                      ? <Loader2 size={12} className="text-white animate-spin" />
                      : <CircleDot size={14} className="text-white" />
                  )}
                  {isPending && <CircleDot size={12} className="text-neutral-300" />}
                </div>
                <span
                  className={[
                    "text-center leading-tight text-[10px] w-20",
                    isDone    ? "text-dental-600"                 : "",
                    isActive  ? "text-dental-700 font-medium"     : "",
                    isPending ? "text-neutral-500"                : "",
                  ].join(" ")}
                >
                  {step.label}
                </span>
              </div>

              {idx < STEPS.length - 1 && (
                <div
                  className={[
                    "flex-1 h-[3px] mx-1 mb-4 transition-colors rounded-full",
                    isDone ? "bg-dental-400" : "bg-neutral-100",
                  ].join(" ")}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
