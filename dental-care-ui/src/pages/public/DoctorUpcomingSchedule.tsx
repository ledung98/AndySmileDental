import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { getDoctorUpcomingSlots, getPublicServices } from "../../api/bookingPublicApi";
import type { DentalServiceItem, DoctorUpcomingSlotItem } from "../../api/bookingPublicApi";
import { getErrorMessage } from "../../utils/errorUtils";
import { isSlotStarted } from "../../utils/bookingUtils";
import { isExamFeeService } from "../../utils/examFee";
import { saveBookingDraft } from "../patient/BookingFlowPage/bookingFlowDraft";
import { addDays, dowShort, fmtDayMonth, fmtLongDate, todayLocalIso } from "../patient/BookingFlowPage/bookingFlowDates";

interface Props {
  doctorStaffId: string;
  doctorName: string;
}

const DAYS = 7;
// Số giờ hiện sẵn trong một ngày, phần còn lại gom vào nút "+N giờ"
const VISIBLE_TIMES = 9;
// Còn từ chừng này chỗ trở xuống mới ghi số chỗ, để con số là tín hiệu chứ không phải nhiễu
const LOW_SLOTS = 2;

const hhmm = (t: string) => t.slice(0, 5);

// Thẻ "Lịch khám" ở cột phải trang bác sĩ: chọn ngày trên dải 7 ngày, rồi chọn giờ chia theo buổi.
// Mỗi lần chỉ hiện giờ của một ngày; tên dịch vụ và phòng ghi một lần cho cả ngày.
// Bấm giờ thì lưu bản nháp đặt lịch (cơ chế có sẵn) rồi vào /booking ở bước xác nhận;
// khách chưa đăng nhập sẽ được luồng đặt lịch mở đăng nhập, xong thì quay lại đúng giờ đã chọn.
export default function DoctorUpcomingSchedule({ doctorStaffId, doctorName }: Props) {
  const navigate = useNavigate();
  const [loaded, setLoaded] = useState<{ id: string; slots: DoctorUpcomingSlotItem[]; services: DentalServiceItem[] } | null>(null);
  // Lựa chọn của người dùng; chưa chọn hoặc lựa chọn không còn hợp lệ thì lấy mặc định
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const [pickedService, setPickedService] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);

  // Tải lịch và danh sách dịch vụ; bỏ kết quả nếu đã đổi bác sĩ
  useEffect(() => {
    let cancelled = false;
    Promise.all([getDoctorUpcomingSlots(doctorStaffId, DAYS), getPublicServices()])
      .then(([slotRes, svcRes]) => {
        if (!cancelled) setLoaded({ id: doctorStaffId, slots: slotRes.data.data, services: svcRes.data.data });
      })
      .catch((err) => {
        if (cancelled) return;
        toast.error(getErrorMessage(err, "Không thể tải lịch khám của bác sĩ"));
        setLoaded({ id: doctorStaffId, slots: [], services: [] });
      });
    return () => { cancelled = true; };
  }, [doctorStaffId]);

  const current = loaded?.id === doctorStaffId ? loaded : null;

  // Dịch vụ phí khám không đặt qua luồng này nên bỏ khỏi lịch, giống danh sách dịch vụ ở luồng đặt lịch
  const serviceById = useMemo(() => {
    const map = new Map<number, DentalServiceItem>();
    (current?.services ?? []).filter((s) => !isExamFeeService(s)).forEach((s) => map.set(s.serviceId, s));
    return map;
  }, [current]);

  const days = useMemo(() => {
    const today = todayLocalIso();
    return Array.from({ length: DAYS }, (_, i) => addDays(today, i));
  }, []);

  // Giờ còn đặt được, gom theo ngày và sắp theo giờ
  const byDay = useMemo(() => {
    const map = new Map<string, DoctorUpcomingSlotItem[]>();
    (current?.slots ?? [])
      .filter((s) => serviceById.has(s.serviceId) && !isSlotStarted(s.workDate, s.startTime))
      .sort((a, b) => a.startTime.localeCompare(b.startTime))
      .forEach((s) => {
        const list = map.get(s.workDate) ?? [];
        list.push(s);
        map.set(s.workDate, list);
      });
    return map;
  }, [current, serviceById]);

  const firstDay = days.find((d) => (byDay.get(d)?.length ?? 0) > 0) ?? null;
  const day = pickedDay && byDay.has(pickedDay) ? pickedDay : firstDay;
  const daySlots = day ? byDay.get(day) ?? [] : [];

  // Dịch vụ trong ngày đang chọn; nhiều dịch vụ thì cho chọn trước
  const dayServices: { serviceId: number; serviceName: string; roomName: string | null }[] = [];
  daySlots.forEach((s) => {
    if (!dayServices.some((d) => d.serviceId === s.serviceId)) {
      dayServices.push({ serviceId: s.serviceId, serviceName: s.serviceName, roomName: s.roomName });
    }
  });
  const service = dayServices.find((s) => s.serviceId === pickedService) ?? dayServices[0] ?? null;
  const times = service ? daySlots.filter((s) => s.serviceId === service.serviceId) : [];
  const shown = expanded ? times : times.slice(0, VISIBLE_TIMES);
  const hiddenCount = times.length - shown.length;
  const morning = shown.filter((s) => s.startTime < "12:00");
  const afternoon = shown.filter((s) => s.startTime >= "12:00");

  const chooseDay = (iso: string) => {
    setPickedDay(iso);
    setPickedService(null);
    setExpanded(false);
  };

  const handlePick = (slot: DoctorUpcomingSlotItem) => {
    const svc = serviceById.get(slot.serviceId);
    if (!svc) return;
    saveBookingDraft({
      step: 3,
      selectedService: svc,
      doctorId: slot.doctorStaffId,
      doctorName,
      workDate: slot.workDate,
      selectedSlot: slot,
    });
    navigate("/booking");
  };

  const bookingLink = `/booking?doctorId=${encodeURIComponent(doctorStaffId)}`;

  const renderGroup = (label: string, list: DoctorUpcomingSlotItem[]) =>
    list.length > 0 && (
      <div>
        <p className="mb-2 text-[13px] font-medium text-muted">{label}</p>
        <div className="grid grid-cols-3 gap-2">
          {list.map((slot) => {
            const low = slot.remainingSlots <= LOW_SLOTS;
            return (
              <button
                key={slot.doctorScheduleId}
                type="button"
                onClick={() => handlePick(slot)}
                aria-label={`Đặt ${hhmm(slot.startTime)} ${day ? fmtLongDate(day) : ""}, còn ${slot.remainingSlots} chỗ`}
                className="flex min-h-11 cursor-pointer flex-col items-center justify-center rounded-xl border border-line bg-surface-raised px-1 py-1.5 text-[15px] font-semibold tabular-nums text-ink transition-colors duration-150 hover:border-brand hover:bg-brand-soft hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                {hhmm(slot.startTime)}
                {low && <span className="text-[12px] font-medium text-warning">còn {slot.remainingSlots} chỗ</span>}
              </button>
            );
          })}
        </div>
      </div>
    );

  return (
    <section className="card p-0! overflow-hidden" aria-labelledby="doctor-schedule-title">
      <div className="px-5 pt-5 pb-4">
        <h2 id="doctor-schedule-title" className="text-[18px] font-semibold text-ink">Lịch khám</h2>
        <p className="text-[13px] text-muted">{DAYS} ngày tới, bấm vào giờ để giữ chỗ</p>
      </div>

      {current === null ? (
        <div className="space-y-3 px-5 pb-5" aria-busy="true" aria-label="Đang tải lịch khám">
          <div className="h-16 rounded-xl bg-surface-subtle animate-pulse" />
          <div className="h-4 w-2/3 rounded bg-surface-subtle animate-pulse" />
          <div className="grid grid-cols-3 gap-2">
            {Array.from({ length: 6 }, (_, i) => <div key={i} className="h-11 rounded-xl bg-surface-subtle animate-pulse" />)}
          </div>
        </div>
      ) : firstDay === null ? (
        <div className="mx-5 mb-5 rounded-xl bg-surface-subtle px-4 py-6 text-center">
          <p className="text-[14px] font-medium text-ink">Chưa có giờ trống trong {DAYS} ngày tới</p>
          <p className="mt-1 text-[13px] text-muted">Xem các ngày xa hơn ở trang đặt lịch.</p>
        </div>
      ) : (
        <>
          {/* Dải ngày: ngày không còn giờ thì mờ và không bấm được */}
          <div className="grid grid-cols-7 gap-1 px-3" role="group" aria-label="Chọn ngày khám">
            {days.map((iso) => {
              const count = byDay.get(iso)?.length ?? 0;
              const active = iso === day;
              return (
                <button
                  key={iso}
                  type="button"
                  disabled={count === 0}
                  onClick={() => chooseDay(iso)}
                  aria-pressed={active}
                  aria-label={`${fmtLongDate(iso)}, ${count > 0 ? `${count} giờ trống` : "không có lịch"}`}
                  className={`flex min-h-16 flex-col items-center justify-center rounded-xl text-center transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                    active
                      ? "bg-brand text-on-brand"
                      : count === 0
                        ? "cursor-not-allowed text-muted/50"
                        : "cursor-pointer text-ink hover:bg-brand-soft"
                  }`}
                >
                  <span className={`text-[12px] font-medium ${active ? "" : "text-muted"}`}>{dowShort(iso)}</span>
                  <span className="text-[16px] font-semibold tabular-nums leading-tight">{fmtDayMonth(iso).slice(0, 2)}</span>
                  <span className={`text-[12px] tabular-nums ${active ? "" : count === 0 ? "" : "text-brand"}`}>
                    {count > 0 ? count : "–"}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-4 space-y-4 border-t border-line px-5 pt-4 pb-5">
            <div>
              <p className="text-[14px] font-medium text-ink">{day && fmtLongDate(day)}</p>
              {dayServices.length > 1 ? (
                <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Chọn dịch vụ">
                  {dayServices.map((s) => (
                    <button
                      key={s.serviceId}
                      type="button"
                      onClick={() => { setPickedService(s.serviceId); setExpanded(false); }}
                      aria-pressed={s.serviceId === service?.serviceId}
                      className={`min-h-11 rounded-full border px-3 text-[13px] transition-colors duration-150 ${
                        s.serviceId === service?.serviceId
                          ? "border-brand bg-brand-soft text-brand"
                          : "border-line text-ink hover:border-brand"
                      }`}
                    >
                      {s.serviceName}
                    </button>
                  ))}
                </div>
              ) : (
                service && (
                  <p className="text-[13px] text-muted">
                    {service.serviceName}
                    {service.roomName ? ` · ${service.roomName}` : ""}
                  </p>
                )
              )}
            </div>

            {renderGroup("Buổi sáng", morning)}
            {renderGroup("Buổi chiều", afternoon)}

            {hiddenCount > 0 && (
              <button type="button" onClick={() => setExpanded(true)} className="btn btn-secondary w-full">
                Xem thêm {hiddenCount} giờ
              </button>
            )}
          </div>
        </>
      )}

      <div className="border-t border-line bg-surface-subtle/60 px-5 py-4">
        <Link to={bookingLink} className="btn btn-primary w-full">
          <i className="ph-bold ph-calendar-plus" aria-hidden="true" />
          Xem ngày khác
        </Link>
      </div>
    </section>
  );
}
