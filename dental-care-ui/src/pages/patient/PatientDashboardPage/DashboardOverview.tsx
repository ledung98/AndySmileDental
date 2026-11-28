import { Link } from "react-router-dom"
import BookingStepper from "../MyBookingsPage/BookingStepper"
import type { PatientNextBookingSummary } from "../../../types/dashboard"
import { formatDate, formatTime } from "./dashboardUtils"
import { formatDoctorName } from "../../../utils/formatUtils";

export function NextBookingBanner({ data }: { data: PatientNextBookingSummary }) {
  const booking = data.nextBooking
  if (!booking) return <section className="card overflow-hidden border-dental-200 bg-dental-50 p-6 sm:p-8"><div className="max-w-xl"><span className="badge badge-info">Chăm sóc nụ cười</span><h2 className="mt-3 text-2xl font-medium text-neutral-800">Bạn chưa có lịch hẹn sắp tới</h2><p className="mt-2 text-sm text-neutral-500">Đặt lịch với bác sĩ phù hợp để được tư vấn và chăm sóc răng miệng đúng lúc.</p><Link className="btn btn-primary mt-5 inline-flex" to="/booking">Đặt lịch ngay</Link></div></section>

  return <section className="card overflow-hidden border-dental-200 bg-dental-50 p-5 sm:p-7"><div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="badge badge-info">Lịch hẹn tiếp theo</span><span className="text-xs text-neutral-500">Mã {booking.bookingCode}</span></div><h2 className="mt-3 text-xl font-medium text-neutral-800 sm:text-2xl">{booking.serviceName}</h2><div className="mt-4 grid gap-3 text-sm text-neutral-600 sm:grid-cols-2"><p><i className="ph ph-calendar-blank mr-2 text-dental-600"/>{formatDate(booking.workDate)}</p><p><i className="ph ph-clock mr-2 text-dental-600"/>{formatTime(booking.startTime)}</p><p><i className="ph ph-stethoscope mr-2 text-dental-600"/>{formatDoctorName(booking.doctorName)}</p><p><i className="ph ph-map-pin mr-2 text-dental-600"/>{booking.roomName ?? "Phòng khám sẽ được cập nhật"}</p></div></div><div className="flex shrink-0 flex-wrap gap-2"><Link className="btn btn-primary" to="/patient/bookings">Xem chi tiết</Link>{booking.cancellable && <Link className="btn btn-secondary" to="/patient/bookings">Hủy lịch</Link>}</div></div><div className="mt-6 border-t border-dental-200 pt-5"><BookingStepper status={booking.bookingStatus}/></div></section>
}

export function SummaryCards({ data }: { data: PatientNextBookingSummary }) {
  const nextLabel = data.daysUntilNextBooking === null ? "Chưa có" : data.daysUntilNextBooking === 0 ? "Hôm nay" : `Còn ${data.daysUntilNextBooking} ngày`
  const cards = [{ icon: "ph-check-circle", label: "Lần khám hoàn thành", value: data.completedVisits }, { icon: "ph-notebook", label: "Kế hoạch đang theo", value: data.activeTreatmentPlans }, { icon: "ph-calendar-check", label: "Lịch hẹn tiếp theo", value: nextLabel }]
  return <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">{cards.map(card => <div className="card flex items-center gap-4 p-5" key={card.label}><div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-dental-50 text-xl text-dental-600"><i className={`ph ${card.icon}`}/></div><div><p className="text-sm text-neutral-500">{card.label}</p><p className="mt-1 text-xl font-medium text-neutral-800">{card.value}</p></div></div>)}</div>
}
