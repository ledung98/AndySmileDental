// Tab Tổng quan: thống kê booking gần nhất, lịch hẹn sắp tới, lần khám cuối, thông tin y tế
import { useNavigate } from "react-router-dom";
import type { PatientDetailResponse } from "../../../../api/patientApi";
import { formatDate, formatTime, BOOKING_STATUS_BADGE } from "../../../../utils/bookingUtils";

interface Props {
  patient: PatientDetailResponse;
  patientId: string;
  navigate: ReturnType<typeof useNavigate>;
  basePath: string;
}

export default function OverviewTab({ patient, patientId, navigate, basePath }: Props) {
  const recent = patient.recentBookings ?? [];
  const totalDone = recent.filter((b) => b.bookingStatus === 4).length;
  const totalCancelled = recent.filter((b) => b.bookingStatus === 5).length;
  const totalNoshow = recent.filter((b) => b.bookingStatus === 6).length;
  const upcomingBooking = recent.find((b) => b.bookingStatus === 0 || b.bookingStatus === 1);
  const lastDone = recent.find((b) => b.bookingStatus === 4);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Tổng lịch hẹn (gần nhất)", value: recent.length, color: "text-dental-700" },
          { label: "Đã hoàn thành", value: totalDone, color: "text-teal-600" },
          { label: "Đã huỷ", value: totalCancelled, color: "text-red-500" },
          { label: "Không đến", value: totalNoshow, color: "text-amber-500" },
        ].map((stat) => (
          <div key={stat.label} className="card p-4 text-center space-y-1">
            <p className={`text-2xl font-medium ${stat.color}`}>{stat.value}</p>
            <p className="text-xs text-neutral-500">{stat.label}</p>
          </div>
        ))}
      </div>

      <div className="card p-5 space-y-3">
        <h3 className="font-medium text-neutral-700 text-sm">Lịch hẹn sắp tới</h3>
        {upcomingBooking ? (
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-neutral-500">Ngày khám</span>
              <span className="font-medium">{formatDate(upcomingBooking.workDate)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">Giờ</span>
              <span className="font-medium">
                {upcomingBooking.startTime
                  ? `${formatTime(upcomingBooking.startTime)} - ${formatTime(upcomingBooking.endTime)}`
                  : "—"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">Bác sĩ</span>
              <span className="font-medium">{upcomingBooking.doctorName ?? "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">Dịch vụ</span>
              <span className="font-medium">{upcomingBooking.serviceName ?? "—"}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-neutral-500">Trạng thái</span>
              <span className={BOOKING_STATUS_BADGE[upcomingBooking.bookingStatus] ?? "badge"}>
                {upcomingBooking.bookingStatusName}
              </span>
            </div>
            <button
              className="btn btn-secondary btn-sm mt-1"
              onClick={() => navigate(`${basePath}/patients/${patientId}/bookings/${upcomingBooking.bookingId}`)}
            >
              Xem booking
            </button>
          </div>
        ) : (
          <p className="text-sm text-neutral-400">Không có lịch hẹn sắp tới</p>
        )}
      </div>

      <div className="card p-5 space-y-3">
        <h3 className="font-medium text-neutral-700 text-sm">Lần khám gần nhất</h3>
        {lastDone ? (
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-neutral-500">Ngày khám</span>
              <span className="font-medium">{formatDate(lastDone.workDate)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">Bác sĩ</span>
              <span className="font-medium">{lastDone.doctorName ?? "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">Dịch vụ</span>
              <span className="font-medium">{lastDone.serviceName ?? "—"}</span>
            </div>
            <button
              className="btn btn-secondary btn-sm mt-1"
              onClick={() => navigate(`${basePath}/patients/${patientId}/bookings/${lastDone.bookingId}`)}
            >
              Xem chi tiết ca khám
            </button>
          </div>
        ) : (
          <p className="text-sm text-neutral-400">Chưa có lần khám nào</p>
        )}
      </div>

      <div className="card p-5 space-y-3">
        <h3 className="font-medium text-neutral-700 text-sm">Thông tin y tế</h3>
        <div className="space-y-2 text-sm">
          <div>
            <p className="text-neutral-400 mb-1">Dị ứng</p>
            <p className="text-neutral-800">
              {patient.allergyNote || <span className="text-neutral-300">Không có ghi chú</span>}
            </p>
          </div>
          <div>
            <p className="text-neutral-400 mb-1">Tiền sử bệnh</p>
            <p className="text-neutral-800">
              {patient.medicalHistory || <span className="text-neutral-300">Không có ghi chú</span>}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
