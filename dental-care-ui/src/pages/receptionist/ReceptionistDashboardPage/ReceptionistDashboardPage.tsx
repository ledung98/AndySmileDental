// Trang Tổng quan lễ tân bản v2: chỉ hiển thị thông tin để theo dõi ca làm việc.
// Mọi thao tác (xác nhận đến, xếp hàng chờ, thu tiền) nằm ở màn hình Vận hành trong ngày.
import { useEffect, useMemo, useState } from "react";
import { getReceptionistHourlyCapacity, getReceptionistPendingInvoices, getReceptionistStatCards, getReceptionistTodayTimeline } from "../../../api/dashboardApi";
import { getReceptionistAvailabilitySignals, getReceptionistQueue } from "../../../api/queueApi";
import { getMyReceptionistProfile, getTodayBookings } from "../../../api/receptionistApi";
import type { BookingTaskResponse } from "../../../api/doctorBookingApi";
import type { ReceptionistCashierSummary, ReceptionistCheckinQueue, ReceptionistHourlyCapacity, ReceptionistPendingInvoices, ReceptionistTodayTimeline } from "../../../types/dashboard";
import type { DoctorAvailabilitySignal, QueueEntrySummary } from "../../../types/queue";
import { ErrorWidget, WidgetSkeleton } from "./DashboardSkeleton";
import { POLLING_INTERVAL_MS } from "./dashboardUtils";
import { OverviewHourlyTimeline, OverviewLiveTiles } from "./OverviewToday";
import { OverviewDoctorsToday, OverviewTomorrow, OverviewWatchList } from "./OverviewPanels";
import { buildDoctorsToday } from "./overviewUtils";

interface QueueData { waiting: QueueEntrySummary[]; called: QueueEntrySummary[] }

// Ngày mai theo giờ máy, định dạng yyyy-MM-dd cho bộ lọc lịch hẹn
const tomorrowIso = () => {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return date.toLocaleDateString("sv-SE");
};

export default function ReceptionistDashboardPage() {
  const [stats, setStats] = useState<[ReceptionistCheckinQueue, ReceptionistCashierSummary] | null>(null);
  const [timeline, setTimeline] = useState<ReceptionistTodayTimeline | null>(null);
  const [queue, setQueue] = useState<QueueData | null>(null);
  const [signals, setSignals] = useState<DoctorAvailabilitySignal[]>([]);
  const [capacity, setCapacity] = useState<ReceptionistHourlyCapacity | null>(null);
  const [pending, setPending] = useState<ReceptionistPendingInvoices | null>(null);
  const [tomorrow, setTomorrow] = useState<{ bookings: BookingTaskResponse[]; total: number } | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [staffName, setStaffName] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const fail = (section: string) => active && setErrors(current => current.includes(section) ? current : [...current, section]);
    const ok = (section: string) => active && setErrors(current => current.filter(item => item !== section));

    // Polling chỉ thay dữ liệu khi tải thành công, giữ dữ liệu cũ khi lỗi để tránh nhấp nháy
    const loadRealtime = () => {
      getReceptionistStatCards().then(data => { if (active) { setStats(data); ok("stats"); setUpdatedAt(new Date()); } }).catch(() => fail("stats"));
      getReceptionistTodayTimeline().then(data => { if (active) { setTimeline(data); ok("timeline"); } }).catch(() => fail("timeline"));
      getReceptionistQueue({}).then(response => { if (active) { setQueue({ waiting: response.data.data.entries, called: response.data.data.calledPatients ?? [] }); ok("queue"); } }).catch(() => fail("queue"));
      getReceptionistAvailabilitySignals().then(response => { if (active) setSignals(response.data.data ?? []); }).catch(() => undefined);
      getReceptionistHourlyCapacity().then(data => { if (active) { setCapacity(data); ok("capacity"); } }).catch(() => fail("capacity"));
      getReceptionistPendingInvoices(10).then(data => { if (active) setPending(data); }).catch(() => undefined);
    };
    loadRealtime();
    // Lấy tên lễ tân để chào, lỗi thì giữ tiêu đề mặc định
    getMyReceptionistProfile().then(response => { if (active) setStaffName(response.data.data?.fullName ?? null); }).catch(() => undefined);
    getTodayBookings({ date: tomorrowIso(), page: 0, size: 8 })
      .then(response => {
        if (!active) return;
        const page = response.data.data;
        // Bỏ các lịch đã huỷ khỏi danh sách ngày mai
        setTomorrow({ bookings: page.content.filter(booking => booking.bookingStatus !== 5), total: page.totalElements });
      })
      .catch(() => fail("tomorrow"));
    const polling = window.setInterval(loadRealtime, POLLING_INTERVAL_MS);
    return () => { active = false; window.clearInterval(polling); };
  }, []);

  const doctors = useMemo(
    () => buildDoctorsToday(queue?.waiting ?? [], queue?.called ?? [], signals, timeline?.slots ?? []),
    [queue, signals, timeline],
  );
  const roomCount = useMemo(() => new Set(doctors.flatMap(doctor => doctor.rooms)).size, [doctors]);
  const totalToday = timeline?.slots.reduce((sum, slot) => sum + slot.bookingCount, 0) ?? null;
  const hasError = (section: string) => errors.includes(section);

  return (
    <div className="space-y-5 animate-fadeIn">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[13px] font-medium text-neutral-500">
            {new Date().toLocaleDateString("vi-VN", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" })}
            {updatedAt && <span className="text-green-700"> · cập nhật {updatedAt.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}, tự làm mới 30 giây/lần</span>}
          </p>
          <h1 className="mt-1 text-2xl font-medium tracking-tight text-neutral-900">
            {staffName ? `Chào ${staffName.trim().split(/\s+/).pop()}` : "Tổng quan lễ tân"}
            {totalToday !== null && `, hôm nay có ${totalToday} lịch hẹn`}
          </h1>
        </div>
        <p className="text-[13px] text-neutral-500">Trang này chỉ để theo dõi. Mọi thao tác nằm ở Vận hành trong ngày.</p>
      </header>

      {stats && timeline && queue
        ? <OverviewLiveTiles queue={stats[0]} cashier={stats[1]} slots={timeline.slots} waiting={queue.waiting} called={queue.called} rooms={roomCount} />
        : hasError("stats") || hasError("timeline") || hasError("queue")
          ? <ErrorWidget message="Không thể tải số liệu hiện tại. Trang sẽ tự thử lại sau 30 giây." />
          : <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">{Array.from({ length: 5 }, (_, index) => <WidgetSkeleton key={index} height="h-28" />)}</div>}

      <section className="flex flex-wrap items-start gap-4">
        {timeline
          ? <OverviewHourlyTimeline capacity={capacity} capacityFailed={hasError("capacity")} slots={timeline.slots} />
          : <div className="min-w-0 flex-[999_1_560px]">{hasError("timeline") ? <ErrorWidget message="Không thể tải lịch hẹn hôm nay." /> : <WidgetSkeleton height="h-[460px]" />}</div>}
        {timeline && queue
          ? <OverviewWatchList urgent={timeline.urgentActions} signals={signals} waiting={queue.waiting} invoices={pending?.invoices ?? []} />
          : <div className="min-w-0 flex-[1_1_320px]"><WidgetSkeleton height="h-[460px]" /></div>}
      </section>

      <section className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
        {queue && timeline ? <OverviewDoctorsToday doctors={doctors} /> : <WidgetSkeleton height="h-64" />}
        {tomorrow ? <OverviewTomorrow bookings={tomorrow.bookings} total={tomorrow.total} /> : hasError("tomorrow") ? <ErrorWidget message="Không thể tải lịch hẹn ngày mai." /> : <WidgetSkeleton height="h-64" />}
      </section>
    </div>
  );
}
