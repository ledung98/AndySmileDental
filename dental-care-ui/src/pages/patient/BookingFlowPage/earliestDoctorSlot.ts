// Chọn sẵn giờ khám gần nhất của một bác sĩ: lưu vào bản nháp đặt lịch (cơ chế có sẵn) để /booking mở thẳng bước xác nhận.
import { getDoctorUpcomingSlots, getPublicServices } from "../../../api/bookingPublicApi";
import { isSlotStarted } from "../../../utils/bookingUtils";
import { isExamFeeService } from "../../../utils/examFee";
import { saveBookingDraft } from "./bookingFlowDraft";

const DAYS = 7;

// Trả true nếu đã lưu bản nháp với giờ gần nhất; false nếu bác sĩ không còn giờ trống trong 7 ngày tới.
// Lỗi mạng được ném ra cho nơi gọi xử lý.
export async function saveEarliestSlotDraft(doctorStaffId: string, doctorName: string): Promise<boolean> {
  const [slotRes, svcRes] = await Promise.all([getDoctorUpcomingSlots(doctorStaffId, DAYS), getPublicServices()]);
  // Dịch vụ phí khám không đặt qua luồng này, giống lịch ở trang bác sĩ
  const services = new Map(svcRes.data.data.filter((s) => !isExamFeeService(s)).map((s) => [s.serviceId, s]));

  const earliest = slotRes.data.data
    .filter((s) => services.has(s.serviceId) && s.remainingSlots > 0 && !isSlotStarted(s.workDate, s.startTime))
    .sort((a, b) => a.workDate.localeCompare(b.workDate) || a.startTime.localeCompare(b.startTime))[0];
  if (!earliest) return false;

  saveBookingDraft({
    step: 3,
    selectedService: services.get(earliest.serviceId)!,
    doctorId: earliest.doctorStaffId,
    doctorName,
    workDate: earliest.workDate,
    selectedSlot: earliest,
  });
  return true;
}
