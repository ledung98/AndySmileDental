import { CalendarCheck, CheckCircle2, ChevronLeft } from "lucide-react";
import type {
  WalkInPatientSearchResult,
  WalkInAvailableSlotResponse,
} from "../../../api/receptionistApi";
import { fmtTime } from "./walkInHelpers";
import { formatDoctorName } from "../../../utils/formatUtils";

export interface BookingResult {
  bookingCode: string;
  patientName: string;
  doctorName: string;
  workDate: string;
  startTime: string;
}

interface Props {
  selectedPatient: WalkInPatientSearchResult | null;
  selectedSlot: WalkInAvailableSlotResponse | null;
  bookingNote: string;
  submitting: boolean;
  bookingResult: BookingResult | null;
  onConfirm: () => void;
  onBack: () => void;
  onReset: () => void;
}

export default function Step3Confirm({
  selectedPatient,
  selectedSlot,
  bookingNote,
  submitting,
  bookingResult,
  onConfirm,
  onBack,
  onReset,
}: Props) {
  // Màn thành công sau khi booking được tạo
  if (bookingResult) {
    return (
      <div className="card text-center space-y-4 py-10">
        <CheckCircle2 size={48} className="mx-auto text-brand" />
        <div>
          <p className="text-lg font-medium text-ink">Tiếp nhận thành công</p>
          <p className="text-sm text-muted mt-1">
            Bệnh nhân đã được tiếp nhận và đang chờ khám
          </p>
        </div>
        <div className="bg-brand-soft rounded-xl px-6 py-4 text-sm space-y-1.5 max-w-xs mx-auto text-left">
          <div className="flex justify-between">
            <span className="text-muted">Mã booking</span>
            <span className="font-medium">{bookingResult.bookingCode}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Bệnh nhân</span>
            <span className="font-medium">{bookingResult.patientName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Bác sĩ</span>
            <span className="font-medium">{bookingResult.doctorName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Giờ khám</span>
            <span className="font-medium">
              {fmtTime(bookingResult.startTime)},{" "}
              {new Date(bookingResult.workDate + "T00:00:00").toLocaleDateString("vi-VN", {
                day: "2-digit",
                month: "2-digit",
              })}
            </span>
          </div>
        </div>
        <button className="btn btn-primary mx-auto" onClick={onReset}>
          Tiếp nhận bệnh nhân tiếp theo
        </button>
      </div>
    );
  }

  // Màn tóm tắt trước khi xác nhận
  return (
    <div className="space-y-4">
      <div className="card space-y-3">
        <h2 className="text-sm font-medium text-ink">Xác nhận thông tin</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="space-y-1.5">
            <p className="text-xs text-muted font-medium uppercase tracking-wide">
              Bệnh nhân
            </p>
            <p className="font-medium">{selectedPatient?.fullName}</p>
            <p className="text-muted">{selectedPatient?.patientCode}</p>
            {selectedPatient?.phoneNumber && (
              <p className="text-muted">{selectedPatient.phoneNumber}</p>
            )}
            {selectedPatient?.allergyNote && (
              <p className="text-danger text-xs">Dị ứng: {selectedPatient.allergyNote}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <p className="text-xs text-muted font-medium uppercase tracking-wide">
              Lịch khám
            </p>
            <p className="font-medium">
              {fmtTime(selectedSlot?.startTime ?? "")} –{" "}
              {fmtTime(selectedSlot?.endTime ?? "")}{" "}
              <span className="text-muted">
                {selectedSlot?.workDate
                  ? new Date(selectedSlot.workDate + "T00:00:00").toLocaleDateString(
                      "vi-VN",
                      { weekday: "short", day: "2-digit", month: "2-digit" }
                    )
                  : ""}
              </span>
            </p>
            <p className="text-muted">{formatDoctorName(selectedSlot?.doctorName)}</p>
            <p className="text-muted">{selectedSlot?.serviceName}</p>
            {selectedSlot?.roomName && (
              <p className="text-muted">Phòng: {selectedSlot.roomName}</p>
            )}
          </div>
        </div>

        {bookingNote && (
          <div className="text-sm text-muted border-t border-line pt-2">
            <span className="text-muted">Ghi chú: </span>
            {bookingNote}
          </div>
        )}
      </div>

      <div className="flex justify-between">
        <button
          className="btn btn-secondary inline-flex items-center gap-1.5"
          onClick={onBack}
          disabled={submitting}
        >
          <ChevronLeft size={14} />
          Quay lại
        </button>
        <button
          className="btn btn-primary inline-flex items-center gap-1.5"
          onClick={onConfirm}
          disabled={submitting}
        >
          {submitting ? (
            <span className="inline-block w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            <CalendarCheck size={14} />
          )}
          Xác nhận tiếp nhận
        </button>
      </div>
    </div>
  );
}
