import { Search, User, ChevronLeft, Zap } from "lucide-react";
import type { AvailableDoctorItem } from "../../../api/bookingPublicApi";
import { DEGREE_LABELS, DOCTOR_AVATAR_BG, DOCTOR_AVATAR_TEXT, todayIso } from "./bookingFlowConstants";
import BookingFlowReveal from "./BookingFlowReveal";
import { formatDoctorName } from "../../../utils/formatUtils";
import { BookingFlowCardSkeleton } from "./BookingFlowStepBar";

interface Step2DoctorProps {
  loading: boolean;
  doctors: AvailableDoctorItem[];
  workDate: string;
  doctorSearch: string;
  setDoctorSearch: (v: string) => void;
  onDateChange: (val: string) => void;
  onFetchDoctors: () => void;
  // Thêm doctorName để orchestrator lưu vào breadcrumb
  onSelectDoctor: (staffId: string | null, doctorName?: string) => void;
  onBack: () => void;
}

export default function BookingFlowStep2Doctor({
  loading,
  doctors,
  workDate,
  doctorSearch,
  setDoctorSearch,
  onDateChange,
  onFetchDoctors,
  onSelectDoctor,
  onBack,
}: Step2DoctorProps) {
  // Lọc bác sĩ theo ô tìm kiếm
  const filteredDoctors = doctors.filter(
    (doc) =>
      !doctorSearch.trim() ||
      doc.fullName.toLowerCase().includes(doctorSearch.trim().toLowerCase())
  );

  return (
    <div className="space-y-5">
      {/* Header row */}
      <div className="flex items-center gap-2">
        <User size={18} className="text-dental-500 shrink-0" />
        <h2 className="font-medium text-neutral-700">Chọn bác sĩ và ngày khám</h2>
      </div>

      {/* Chọn ngày — reactive: onChange tự fetch, không cần nút "Tìm" */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <label htmlFor="booking-work-date" className="text-xs text-neutral-500 mb-1.5 block font-medium">Ngày khám</label>
          <input
            id="booking-work-date"
            type="date"
            className="form-input w-full text-sm"
            value={workDate}
            min={todayIso()}
            onChange={(e) => onDateChange(e.target.value)}
          />
        </div>
        <div className="flex-1">
          <label htmlFor="booking-doctor-search" className="text-xs text-neutral-500 mb-1.5 block font-medium">Tìm bác sĩ</label>
          <div className="relative">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
            />
            <input
              id="booking-doctor-search"
              type="text"
              className="form-input form-input-icon-left w-full text-sm"
              placeholder="Tìm theo tên..."
              value={doctorSearch}
              onChange={(e) => setDoctorSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      {loading ? (
        <BookingFlowCardSkeleton count={3} />
      ) : (
        <div className="space-y-3">
          {/* Card "Bất kỳ bác sĩ" — nổi bật hơn với card-accent + icon Zap */}
          {!doctorSearch.trim() && (
            <BookingFlowReveal>
              <button
                onClick={() => onSelectDoctor(null, "Bất kỳ bác sĩ")}
                className="w-full text-left rounded-2xl border border-dental-200 bg-dental-50/50 hover:bg-dental-50 hover:border-dental-300 hover:shadow-sm transition-all p-4 group"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-dental-100 flex items-center justify-center shrink-0 group-hover:bg-dental-200 transition-colors">
                      <Zap size={18} className="text-dental-600" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-dental-800 text-sm">Bất kỳ bác sĩ</p>
                        <span className="badge badge-success text-[10px]">Tối ưu nhất</span>
                      </div>
                      <p className="text-xs text-neutral-500 mt-0.5">
                        Hệ thống tự chọn bác sĩ phù hợp và sắp xếp lịch sớm nhất cho bạn
                      </p>
                    </div>
                  </div>
                  <ChevronLeft size={16} className="text-dental-400 rotate-180 shrink-0" />
                </div>
              </button>
            </BookingFlowReveal>
          )}

          {/* Danh sách bác sĩ cụ thể */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {filteredDoctors.map((doc, i) => {
              // Gắn học vị theo degree, nếu tên trong dữ liệu đã có học vị thì giữ nguyên để không lặp
              const displayName = doc.degree != null
                ? formatDoctorName(doc.fullName, DEGREE_LABELS[doc.degree] + ".")
                : doc.fullName;
              return (
                <BookingFlowReveal key={doc.staffId} delay={(i + 1) * 60}>
                  <button
                    onClick={() => onSelectDoctor(doc.staffId, displayName)}
                    className="card w-full text-left hover:border-dental-300 hover:bg-dental-50/50 hover:shadow-sm transition-all cursor-pointer p-4"
                  >
                    <div className="flex items-center gap-3">
                      {doc.avatarUrl ? (
                        <img
                          src={doc.avatarUrl}
                          className="w-10 h-10 rounded-xl object-cover shrink-0"
                          alt=""
                        />
                      ) : (
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                            DOCTOR_AVATAR_BG[i % DOCTOR_AVATAR_BG.length]
                          }`}
                        >
                          <span
                            className={`font-medium text-sm ${
                              DOCTOR_AVATAR_TEXT[i % DOCTOR_AVATAR_TEXT.length]
                            }`}
                          >
                            {doc.fullName.charAt(0).toUpperCase()}
                          </span>
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="font-medium text-neutral-800 text-sm truncate">
                          {displayName}
                        </p>
                        <p className="text-xs text-neutral-400 mt-0.5">{doc.departmentName}</p>
                      </div>
                    </div>
                  </button>
                </BookingFlowReveal>
              );
            })}
          </div>

          {/* Empty state khi không có bác sĩ */}
          {!loading && doctors.length === 0 && (
            <BookingFlowReveal>
              <div className="rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 py-10 text-center">
                <div className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center mx-auto mb-3">
                  <User size={18} className="text-neutral-400" />
                </div>
                <p className="text-sm font-medium text-neutral-600">Không có bác sĩ khả dụng</p>
                <p className="text-xs text-neutral-400 mt-1 max-w-xs mx-auto">
                  Không có bác sĩ nào trống lịch vào ngày này. Thử đổi ngày khám hoặc chọn "Bất kỳ bác sĩ".
                </p>
                <button
                  className="btn btn-secondary text-xs mt-4"
                  onClick={() => setTimeout(onFetchDoctors, 0)}
                >
                  Thử lại
                </button>
              </div>
            </BookingFlowReveal>
          )}
        </div>
      )}

      <button className="btn btn-secondary text-sm" onClick={onBack}>
        <ChevronLeft size={14} /> Quay lại
      </button>
    </div>
  );
}
