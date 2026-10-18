import { Search, UserPlus, CheckCircle2, ChevronRight, ChevronDown } from "lucide-react";
import type {
  WalkInPatientSearchResult,
  WalkInPatientRequest,
} from "../../../api/receptionistApi";
import { GENDER_LABELS } from "./walkInHelpers";

// Skeleton một card bệnh nhân
function PatientCardSkeleton() {
  return (
    <div className="animate-pulse border border-neutral-200 rounded-xl p-4 space-y-2">
      <div className="h-4 bg-neutral-100 rounded w-1/2" />
      <div className="h-3 bg-neutral-100 rounded w-1/3" />
    </div>
  );
}

interface Props {
  // Tìm kiếm
  searchKeyword: string;
  onSearchKeywordChange: (v: string) => void;
  onSearch: () => void;
  searching: boolean;
  searchResults: WalkInPatientSearchResult[];

  // Chọn bệnh nhân
  selectedPatient: WalkInPatientSearchResult | null;
  onSelectPatient: (p: WalkInPatientSearchResult | null) => void;

  // Tạo mới
  showCreateForm: boolean;
  onToggleCreateForm: () => void;
  newPatient: WalkInPatientRequest;
  onNewPatientChange: (p: WalkInPatientRequest) => void;
  creating: boolean;
  onCreatePatient: () => void;

  // Điều hướng
  onNext: () => void;
}

export default function Step1FindPatient({
  searchKeyword,
  onSearchKeywordChange,
  onSearch,
  searching,
  searchResults,
  selectedPatient,
  onSelectPatient,
  showCreateForm,
  onToggleCreateForm,
  newPatient,
  onNewPatientChange,
  creating,
  onCreatePatient,
  onNext,
}: Props) {
  return (
    <div className="space-y-4">
      {/* Ô tìm kiếm */}
      <div className="card space-y-3">
        <h2 className="text-sm font-medium text-neutral-700">
          Tìm kiếm bệnh nhân trong hệ thống
        </h2>
        <div className="flex gap-2">
          <input
            className="form-input flex-1"
            placeholder="Nhập tên, số điện thoại hoặc mã bệnh nhân..."
            value={searchKeyword}
            onChange={(e) => onSearchKeywordChange(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && onSearch()}
          />
          <button
            className="btn btn-primary inline-flex items-center gap-1.5"
            onClick={onSearch}
            disabled={searching}
          >
            {searching ? (
              <span className="inline-block w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <Search size={14} />
            )}
            Tìm
          </button>
        </div>

        {/* Skeleton khi đang tìm */}
        {searching && (
          <div className="space-y-2 pt-1">
            {Array.from({ length: 3 }).map((_, i) => (
              <PatientCardSkeleton key={i} />
            ))}
          </div>
        )}

        {/* Kết quả tìm kiếm */}
        {!searching && searchResults.length > 0 && (
          <div className="space-y-2 pt-1">
            <p className="text-xs text-neutral-400">
              {searchResults.length} kết quả — chọn đúng bệnh nhân
            </p>
            {searchResults.map((p) => (
              <div
                key={p.patientId}
                onClick={() =>
                  onSelectPatient(selectedPatient?.patientId === p.patientId ? null : p)
                }
                className={`cursor-pointer border rounded-xl p-4 transition-all ${
                  selectedPatient?.patientId === p.patientId
                    ? "border-dental-400 bg-dental-50"
                    : "border-neutral-200 hover:border-dental-200 hover:bg-neutral-50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-neutral-800">
                        {p.fullName}
                      </span>
                      {p.hasAccount && (
                        <span className="badge badge-success text-xs">Có tài khoản</span>
                      )}
                    </div>
                    <div className="text-xs text-neutral-400 mt-0.5 flex gap-2">
                      <span>{p.patientCode}</span>
                      {p.phoneNumber && <span>{p.phoneNumber}</span>}
                      <span>{GENDER_LABELS[p.gender]}</span>
                      <span>{new Date(p.dateOfBirth).toLocaleDateString("vi-VN")}</span>
                    </div>
                    {p.allergyNote && (
                      <div className="text-xs text-red-500 mt-1">
                        Dị ứng: {p.allergyNote}
                      </div>
                    )}
                  </div>
                  {selectedPatient?.patientId === p.patientId && (
                    <CheckCircle2 size={18} className="text-dental-600 shrink-0" />
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Form tạo bệnh nhân mới */}
      <div
        className="card space-y-3 cursor-pointer select-none"
        onClick={onToggleCreateForm}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-dental-700 font-medium">
            <UserPlus size={15} />
            {showCreateForm ? "Ẩn form tạo mới" : "Bệnh nhân chưa có trong hệ thống — tạo mới"}
          </div>
          <ChevronDown
            size={15}
            className={`text-dental-500 transition-transform duration-200 ${showCreateForm ? "rotate-180" : ""}`}
          />
        </div>

        {showCreateForm && (
          <div className="space-y-3 pt-1" onClick={(e) => e.stopPropagation()}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="form-label">Họ tên *</label>
                <input
                  className="form-input"
                  placeholder="Nguyễn Văn A"
                  value={newPatient.fullName}
                  onChange={(e) =>
                    onNewPatientChange({ ...newPatient, fullName: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="form-label">Số điện thoại</label>
                <input
                  className="form-input"
                  placeholder="0901234567"
                  value={newPatient.phoneNumber ?? ""}
                  onChange={(e) =>
                    onNewPatientChange({ ...newPatient, phoneNumber: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="form-label">Giới tính *</label>
                <select
                  className="form-input"
                  value={newPatient.gender}
                  onChange={(e) =>
                    onNewPatientChange({ ...newPatient, gender: Number(e.target.value) })
                  }
                >
                  <option value={0}>Nam</option>
                  <option value={1}>Nữ</option>
                  <option value={2}>Khác</option>
                </select>
              </div>
              <div>
                <label className="form-label">Ngày sinh *</label>
                <input
                  type="date"
                  className="form-input"
                  value={newPatient.dateOfBirth}
                  onChange={(e) =>
                    onNewPatientChange({ ...newPatient, dateOfBirth: e.target.value })
                  }
                />
              </div>
              <div className="sm:col-span-2">
                <label className="form-label">Dị ứng / ghi chú</label>
                <input
                  className="form-input"
                  placeholder="Dị ứng thuốc, ghi chú đặc biệt..."
                  value={newPatient.allergyNote ?? ""}
                  onChange={(e) =>
                    onNewPatientChange({ ...newPatient, allergyNote: e.target.value })
                  }
                />
              </div>
            </div>
            <button
              className="btn btn-primary inline-flex items-center gap-1.5"
              onClick={onCreatePatient}
              disabled={creating}
            >
              {creating ? (
                <span className="inline-block w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <UserPlus size={14} />
              )}
              Tạo bệnh nhân
            </button>
          </div>
        )}
      </div>

      {/* Nút tiếp tục — chỉ hiện khi đã chọn được bệnh nhân */}
      {selectedPatient && (
        <div className="flex justify-end">
          <button
            className="btn btn-primary inline-flex items-center gap-1.5"
            onClick={onNext}
          >
            Tiếp theo: Chọn giờ khám
            <ChevronRight size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
