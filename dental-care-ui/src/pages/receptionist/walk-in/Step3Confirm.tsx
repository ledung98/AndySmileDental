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
        <CheckCircle2 size={48} className="mx-auto text-dental-500" />
        <div>
          <p className="text-lg font-medium text-neutral-800">Tiếp nhận thành công</p>
          <p className="text-sm text-neutral-500 mt-1">
            Bệnh nhân đã được tiếp nhận và đang chờ khám
          </p>
        </div>
        <div className="bg-dental-50 rounded-xl px-6 py-4 text-sm space-y-1.5 max-w-xs mx-auto text-left">
          <div className="flex justify-between">
            <span className="text-neutral-500">Mã booking</span>
            <span className="font-medium">{bookingResult.bookingCode}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-500">Bệnh nhân</span>
            <span className="font-medium">{bookingResult.patientName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-500">Bác sĩ</span>
            <span className="font-medium">{bookingResult.doctorName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-500">Giờ khám</span>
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
        <h2 className="text-sm font-medium text-neutral-700">Xác nhận thông tin</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="space-y-1.5">
            <p className="text-xs text-neutral-400 font-medium uppercase tracking-wide">
              Bệnh nhân
            </p>
            <p className="font-medium">{selectedPatient?.fullName}</p>
            <p className="text-neutral-500">{selectedPatient?.patientCode}</p>
            {selectedPatient?.phoneNumber && (
              <p className="text-neutral-500">{selectedPatient.phoneNumber}</p>
            )}
            {selectedPatient?.allergyNote && (
              <p className="text-red-500 text-xs">Dị ứng: {selectedPatient.allergyNote}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <p className="text-xs text-neutral-400 font-medium uppercase tracking-wide">
              Lịch khám
            </p>
            <p className="font-medium">
              {fmtTime(selectedSlot?.startTime ?? "")} –{" "}
              {fmtTime(selectedSlot?.endTime ?? "")}{" "}
              <span className="text-neutral-400">
                {selectedSlot?.workDate
                  ? new Date(selectedSlot.workDate + "T00:00:00").toLocaleDateString(
                      "vi-VN",
                      { weekday: "short", day: "2-digit", month: "2-digit" }
                    )
                  : ""}
              </span>
            </p>
            <p className="text-neutral-500">{formatDoctorName(selectedSlot?.doctorName)}</p>
            <p className="text-neutral-500">{selectedSlot?.serviceName}</p>
            {selectedSlot?.roomName && (
              <p className="text-neutral-500">Phòng: {selectedSlot.roomName}</p>
            )}
          </div>
        </div>

        {bookingNote && (
          <div className="text-sm text-neutral-600 border-t border-neutral-100 pt-2">
            <span className="text-neutral-400">Ghi chú: </span>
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
