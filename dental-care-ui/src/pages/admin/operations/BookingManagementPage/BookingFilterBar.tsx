// Thanh filter: tìm kiếm, lọc trạng thái, ngày khám
import FilterBar, { FilterSearch, FilterSelect, FilterDate, FilterAction } from "../../../../components/ui/FilterBar";
import { BOOKING_STATUS_OPTIONS } from "./bookingManagementUtils";

interface BookingFilterBarProps {
  keyword: string;
  searchType: "bookingCode" | "patientName";
  statusFilter: string;
  workDate: string;
  onKeywordChange: (v: string) => void;
  onSearchTypeChange: (v: "bookingCode" | "patientName") => void;
  onStatusFilterChange: (v: string) => void;
  onWorkDateChange: (v: string) => void;
  onSearch: () => void;
  onReset: () => void;
}

export default function BookingFilterBar({
  keyword,
  searchType,
  statusFilter,
  workDate,
  onKeywordChange,
  onSearchTypeChange,
  onStatusFilterChange,
  onWorkDateChange,
  onSearch,
  onReset,
}: BookingFilterBarProps) {
  return (
    <FilterBar>
      {/* Loại tìm kiếm + ô keyword */}
      <div className="flex gap-2 shrink-0">
        <select
          value={searchType}
          onChange={(e) => onSearchTypeChange(e.target.value as "bookingCode" | "patientName")}
          className="form-input w-36"
        >
          <option value="bookingCode">Mã lịch hẹn</option>
          <option value="patientName">Tên bệnh nhân</option>
        </select>
        <FilterSearch
          value={keyword}
          onChange={onKeywordChange}
          onSearch={onSearch}
          placeholder={searchType === "bookingCode" ? "AND-20260616-..." : "Nguyễn Văn A..."}
        />
      </div>

      <FilterSelect
        value={statusFilter}
        onChange={onStatusFilterChange}
        options={BOOKING_STATUS_OPTIONS}
      />

      <FilterDate value={workDate} onChange={onWorkDateChange} label="Ngày khám" />

      <FilterAction label="Khôi phục bộ lọc" onClick={onReset} />
    </FilterBar>
  );
}
