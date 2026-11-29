import { Search, User, ChevronLeft, ChevronRight, Zap } from "lucide-react";
import type { AvailableDoctorItem, DentalServiceItem } from "../../../api/bookingPublicApi";
import { doctorDisplayName } from "./bookingFlowConstants";
import BookingFlowReveal from "./BookingFlowReveal";
import BookingFlowDatePicker from "./BookingFlowDatePicker";
import { BookingFlowCardSkeleton } from "./BookingFlowStepBar";
import { fmtLongDate } from "./bookingFlowDates";

interface Step2DoctorProps {
  service: DentalServiceItem;
  loading: boolean;
  doctors: AvailableDoctorItem[];
  workDate: string;
  selectedDoctorId: string | null;
  doctorSearch: string;
  setDoctorSearch: (v: string) => void;
  onDateChange: (val: string) => void;
  onSelectDoctor: (staffId: string | null, doctorName?: string) => void;
  onBack: () => void;
}

// Bước "Bác sĩ và ngày": dải ngày có số khung trống của mọi bác sĩ, rồi chọn bác sĩ khám ngày đó.
// Ngày không còn lịch bị khoá sẵn trên dải nên bệnh nhân không đi vào ngõ cụt.
export default function BookingFlowStep2Doctor({
  service,
  loading,
  doctors,
  workDate,
  selectedDoctorId,
  doctorSearch,
  setDoctorSearch,
  onDateChange,
  onSelectDoctor,
  onBack,
}: Step2DoctorProps) {
  const filteredDoctors = doctors.filter(
    (doc) => !doctorSearch.trim() || doc.fullName.toLowerCase().includes(doctorSearch.trim().toLowerCase()),
  );
  const totalSlots = doctors.reduce((sum, d) => sum + d.availableSlotCount, 0);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-medium text-neutral-800">Chọn ngày và bác sĩ</h2>
        <p className="text-sm text-neutral-500 mt-0.5">
          {service.serviceName}
          {service.durationMinutes ? ` · ${service.durationMinutes} phút` : ""}
        </p>
      </div>

      <BookingFlowDatePicker
        serviceId={service.serviceId}
        doctorStaffId={null}
        value={workDate}
        onChange={onDateChange}
        autoSelectEarliest
      />

      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end gap-3 justify-between">
          <p className="text-sm font-medium text-neutral-700">
            Bác sĩ nhận lịch {workDate ? fmtLongDate(workDate) : ""}
          </p>
          {doctors.length > 3 && (
            <div className="relative sm:w-64">
              <label htmlFor="booking-doctor-search" className="sr-only">Tìm bác sĩ theo tên</label>
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none" />
              <input
                id="booking-doctor-search"
                type="search"
                className="form-input form-input-icon-left w-full text-sm"
                placeholder="Tìm theo tên..."
                value={doctorSearch}
                onChange={(e) => setDoctorSearch(e.target.value)}
              />
            </div>
          )}
        </div>

        {loading ? (
          <BookingFlowCardSkeleton count={2} />
        ) : doctors.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 py-8 px-4 text-center">
            <User size={18} className="text-neutral-400 mx-auto mb-2" aria-hidden="true" />
            <p className="text-sm font-medium text-neutral-600">Ngày này chưa có bác sĩ nhận lịch dịch vụ này</p>
            <p className="text-xs text-neutral-500 mt-1">Chọn một ngày có ghi số khung trên dải ngày phía trên.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {!doctorSearch.trim() && doctors.length > 1 && (
              <BookingFlowReveal>
                <button
                  type="button"
                  aria-pressed={selectedDoctorId === null}
                  onClick={() => onSelectDoctor(null, "Bất kỳ bác sĩ")}
                  className="w-full text-left rounded-2xl border border-dental-200 bg-dental-50/50 hover:bg-dental-50 hover:border-dental-300 dark:bg-dental-500/10 dark:border-dental-500/30 transition-colors p-4 flex items-center gap-3"
                >
                  <div className="w-10 h-10 rounded-xl bg-dental-100 dark:bg-dental-500/20 flex items-center justify-center shrink-0">
                    <Zap size={18} className="text-dental-600 dark:text-dental-300" aria-hidden="true" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-dental-800 dark:text-dental-100 text-sm">Bất kỳ bác sĩ</p>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Xem chung {totalSlots} khung trống của {doctors.length} bác sĩ, chọn giờ hợp nhất
                    </p>
                  </div>
                  <ChevronRight size={16} className="text-dental-400 shrink-0" aria-hidden="true" />
                </button>
              </BookingFlowReveal>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredDoctors.map((doc, i) => {
                const name = doctorDisplayName(doc);
                return (
                  <BookingFlowReveal key={doc.staffId} delay={(i + 1) * 60}>
                    <button
                      type="button"
                      aria-pressed={selectedDoctorId === doc.staffId}
                      onClick={() => onSelectDoctor(doc.staffId, name)}
                      className="card w-full text-left hover:border-dental-300 hover:bg-dental-50/50 dark:hover:bg-dental-500/10 transition-colors cursor-pointer p-4 flex items-center gap-3"
                    >
                      {doc.avatarUrl ? (
                        <img src={doc.avatarUrl} className="w-11 h-11 rounded-xl object-cover shrink-0" alt="" />
                      ) : (
                        <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 bg-dental-100 dark:bg-dental-500/20">
                          <span className="font-medium text-sm text-dental-700 dark:text-dental-200">
                            {doc.fullName.charAt(0).toUpperCase()}
                          </span>
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-neutral-800 text-sm truncate">{name}</p>
                        <p className="text-xs text-neutral-500 mt-0.5 truncate">
                          {doc.departmentName}
                          {doc.experienceYears ? ` · ${doc.experienceYears} năm kinh nghiệm` : ""}
                        </p>
                      </div>
                      <span className="text-xs font-medium text-dental-700 dark:text-dental-200 shrink-0 tabular-nums">
                        {doc.availableSlotCount} khung
                      </span>
                    </button>
                  </BookingFlowReveal>
                );
              })}
            </div>
            {filteredDoctors.length === 0 && (
              <p className="text-sm text-neutral-500">Không có bác sĩ nào khớp "{doctorSearch.trim()}".</p>
            )}
          </div>
        )}
      </div>

      <button type="button" className="btn btn-secondary text-sm" onClick={onBack}>
        <ChevronLeft size={14} /> Quay lại
      </button>
    </div>
  );
}
