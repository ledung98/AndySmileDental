import { Search, Stethoscope, Clock, LogIn, Smile } from "lucide-react";
import type { DentalServiceItem } from "../../../api/bookingPublicApi";
import {
  SERVICE_TYPE_BADGE_CLASS,
  SERVICE_TYPE_LABELS,
  SERVICE_TYPE_ICON,
} from "./bookingFlowConstants";
import BookingFlowReveal from "./BookingFlowReveal";
import { BookingFlowCardSkeleton } from "./BookingFlowStepBar";

interface Step1ServiceProps {
  isPatient: boolean;
  loading: boolean;
  services: DentalServiceItem[];
  departmentFilter: string;
  setDepartmentFilter: (v: string) => void;
  serviceSearch: string;
  setServiceSearch: (v: string) => void;
  onSelectService: (svc: DentalServiceItem) => void;
  onLoginRequest: () => void;
}

export default function BookingFlowStep1Service({
  isPatient,
  loading,
  services,
  departmentFilter,
  setDepartmentFilter,
  serviceSearch,
  setServiceSearch,
  onSelectService,
  onLoginRequest,
}: Step1ServiceProps) {

  // Danh sách khoa duy nhất — dùng cho dropdown filter
  const departmentOptions = (() => {
    const map = new Map<number, string>();
    for (const s of services) {
      if (!map.has(s.departmentId)) map.set(s.departmentId, s.departmentName);
    }
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  })();

  // Lọc dịch vụ theo khoa + tìm kiếm tên
  const filteredServices = (() => {
    let list = services;
    if (departmentFilter) {
      const deptId = Number(departmentFilter);
      const inDept = services.filter((s) => s.departmentId === deptId);
      const consultations = services.filter(
        (s) => s.serviceType === 3 && s.departmentId !== deptId
      );
      list = [...inDept, ...consultations];
    }
    if (serviceSearch.trim()) {
      const kw = serviceSearch.trim().toLowerCase();
      list = list.filter((s) => s.serviceName.toLowerCase().includes(kw));
    }
    return list;
  })();

  const hasFilter = !!departmentFilter || !!serviceSearch.trim();

  return (
    <div className="space-y-4">
      {/* Banner đăng nhập — friendly thay vì cảnh báo amber */}
      {!isPatient && (
        <BookingFlowReveal>
          <div className="rounded-2xl border border-dental-100 bg-dental-50 px-5 py-4 flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-dental-100 flex items-center justify-center shrink-0">
                <LogIn size={16} className="text-dental-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-dental-800">Đăng nhập để đặt lịch</p>
                <p className="text-xs text-dental-600/70 mt-0.5">
                  Dịch vụ, bác sĩ và lịch sử khám được lưu tự động
                </p>
              </div>
            </div>
            <button className="btn btn-primary text-sm shrink-0" onClick={onLoginRequest}>
              Đăng nhập ngay
            </button>
          </div>
        </BookingFlowReveal>
      )}

      {/* Filter row: label + dropdown + search */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Stethoscope size={18} className="text-dental-500 shrink-0" />
            <h2 className="font-medium text-neutral-700">Chọn dịch vụ</h2>
            {!loading && services.length > 0 && (
              <span className="text-xs text-neutral-400">
                ({filteredServices.length}/{services.length})
              </span>
            )}
          </div>
          {departmentOptions.length > 0 && (
            <select
              aria-label="Lọc theo khoa"
              className="form-input text-sm py-1.5"
              style={{ width: "auto" }}
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
            >
              <option value="">Tất cả khoa</option>
              {departmentOptions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="relative">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
          />
          <input
            type="search"
            aria-label="Tìm dịch vụ theo tên"
            className="form-input form-input-icon-left text-sm"
            placeholder="Tìm dịch vụ theo tên..."
            value={serviceSearch}
            onChange={(e) => setServiceSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Danh sách dịch vụ */}
      {loading ? (
        <BookingFlowCardSkeleton count={6} />
      ) : filteredServices.length === 0 ? (
        <BookingFlowReveal>
          <div className="rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 py-10 text-center">
            <div className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center mx-auto mb-3">
              <Smile size={18} className="text-neutral-400" />
            </div>
            <p className="text-sm font-medium text-neutral-600">
              {hasFilter ? "Không tìm thấy dịch vụ phù hợp" : "Chưa có dịch vụ nào"}
            </p>
            <p className="text-xs text-neutral-400 mt-1">
              {hasFilter
                ? "Thử thay đổi từ khóa hoặc chọn khoa khác"
                : "Vui lòng thử lại sau"}
            </p>
            {hasFilter && (
              <button
                className="btn btn-secondary text-xs mt-4"
                onClick={() => {
                  setServiceSearch("");
                  setDepartmentFilter("");
                }}
              >
                Khôi phục bộ lọc
              </button>
            )}
          </div>
        </BookingFlowReveal>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filteredServices.map((svc, i) => (
            <BookingFlowReveal key={svc.serviceId} delay={i * 50}>
              <button
                onClick={() => onSelectService(svc)}
                className="card card-hue-hover w-full text-left cursor-pointer group"
              >
                <span className="draw-card-sides" aria-hidden="true" />
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-dental-50 flex items-center justify-center shrink-0 group-hover:bg-dental-100 transition-colors">
                      <i
                        className={`ph-duotone ${
                          SERVICE_TYPE_ICON[svc.serviceType] ?? "ph-tooth"
                        } text-dental-500 text-lg`}
                      />
                    </div>
                    <div>
                      <p className="font-medium text-neutral-800 text-sm leading-snug">
                        {svc.serviceName}
                      </p>
                      {svc.departmentName && (
                        <p className="text-xs text-neutral-400 mt-0.5">{svc.departmentName}</p>
                      )}
                    </div>
                  </div>
                  <span
                    className={`badge shrink-0 ${
                      SERVICE_TYPE_BADGE_CLASS[svc.serviceType] ?? "badge-success"
                    }`}
                  >
                    {SERVICE_TYPE_LABELS[svc.serviceType] ?? "Dịch vụ"}
                  </span>
                </div>
                <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-neutral-100">
                  <span className="text-sm text-dental-600 font-medium">
                    {svc.price > 0
                      ? svc.price.toLocaleString("vi-VN") + "đ"
                      : "Miễn phí"}
                  </span>
                  <span className="text-xs text-neutral-400 flex items-center gap-1">
                    <Clock size={11} />
                    {svc.durationMinutes} phút
                  </span>
                </div>
              </button>
            </BookingFlowReveal>
          ))}
        </div>
      )}
    </div>
  );
}
