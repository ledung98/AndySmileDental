import { Search, User, ChevronLeft, ChevronRight, Zap } from "lucide-react";
import type { AvailableDoctorItem, AvailableSlotItem, DentalServiceItem } from "../../../api/bookingPublicApi";
import BookingFlowEarliest from "./BookingFlowEarliest";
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
  onPickEarliest: (slot: AvailableSlotItem) => void;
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
  onPickEarliest,
  onBack,
}: Step2DoctorProps) {
  const filteredDoctors = doctors.filter(
    (doc) => !doctorSearch.trim() || doc.fullName.toLowerCase().includes(doctorSearch.trim().toLowerCase()),
  );
  const totalSlots = doctors.reduce((sum, d) => sum + d.availableSlotCount, 0);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-medium text-ink">Chọn ngày và bác sĩ</h2>
        <p className="text-sm text-muted mt-0.5">
          {service.serviceName}
          {service.durationMinutes ? ` · ${service.durationMinutes} phút` : ""}
        </p>
      </div>

      <BookingFlowEarliest service={service} onPick={onPickEarliest} />

      <BookingFlowDatePicker
        serviceId={service.serviceId}
        doctorStaffId={null}
        value={workDate}
        onChange={onDateChange}
        autoSelectEarliest
      />

      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end gap-3 justify-between">
          <p className="text-sm font-medium text-ink">
            Bác sĩ nhận lịch {workDate ? fmtLongDate(workDate) : ""}
          </p>
          {doctors.length > 3 && (
            <div className="relative sm:w-64">
              <label htmlFor="booking-doctor-search" className="sr-only">Tìm bác sĩ theo tên</label>
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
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
          <div className="rounded-2xl border border-dashed border-line bg-surface-subtle py-8 px-4 text-center">
            <User size={18} className="text-muted mx-auto mb-2" aria-hidden="true" />
            <p className="text-sm font-medium text-muted">Ngày này chưa có bác sĩ nhận lịch dịch vụ này</p>
            <p className="text-xs text-muted mt-1">Chọn một ngày có ghi số giờ khám trống trên dải ngày phía trên.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {!doctorSearch.trim() && doctors.length > 1 && (
              <BookingFlowReveal>
                <button
                  type="button"
                  aria-pressed={selectedDoctorId === null}
                  onClick={() => onSelectDoctor(null, "Bất kỳ bác sĩ")}
                  className="w-full text-left rounded-2xl border border-brand/25 bg-brand-soft/50 hover:bg-brand-soft hover:border-brand/40 transition-colors p-4 flex items-center gap-3"
                >
                  <div className="w-10 h-10 rounded-xl bg-brand-soft flex items-center justify-center shrink-0">
                    <Zap size={18} className="text-brand" aria-hidden="true" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-brand text-sm">Bất kỳ bác sĩ</p>
                    <p className="text-xs text-muted mt-0.5">
                      Xem chung {totalSlots} giờ khám trống của {doctors.length} bác sĩ, chọn giờ hợp nhất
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
                      className="card w-full text-left hover:border-brand/40 hover:bg-brand-soft/50 transition-colors cursor-pointer p-4 flex items-center gap-3"
                    >
                      {doc.avatarUrl ? (
                        <img src={doc.avatarUrl} className="w-11 h-11 rounded-xl object-cover shrink-0" alt="" />
                      ) : (
                        <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 bg-brand-soft">
                          <span className="font-medium text-sm text-brand">
                            {doc.fullName.charAt(0).toUpperCase()}
                          </span>
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-ink text-sm truncate">{name}</p>
                        <p className="text-xs text-muted mt-0.5 truncate">
                          {doc.departmentName}
                          {doc.experienceYears ? ` · ${doc.experienceYears} năm kinh nghiệm` : ""}
                        </p>
                      </div>
                      <span className="text-xs font-medium text-brand shrink-0 tabular-nums">
                        {doc.availableSlotCount} giờ trống
                      </span>
                    </button>
                  </BookingFlowReveal>
                );
              })}
            </div>
            {filteredDoctors.length === 0 && (
              <p className="text-sm text-muted">Không có bác sĩ nào khớp "{doctorSearch.trim()}".</p>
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
