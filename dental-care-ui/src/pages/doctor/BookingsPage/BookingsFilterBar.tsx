// Filter bar cho BookingsPage: chọn ngày khám, lọc trạng thái, tìm theo tên/mã booking
import FilterBar, { FilterDate, FilterSelect, FilterSearch } from "../../../components/ui/FilterBar";
import { STATUS_OPTIONS } from "./bookingsUtils";

interface BookingsFilterBarProps {
  date: string;
  statusFilter: number | "";
  keywordInput: string;
  onDateChange: (val: string) => void;
  onStatusChange: (val: string) => void;
  onKeywordInputChange: (val: string) => void;
  onSearch: () => void;
}

export default function BookingsFilterBar({
  date,
  statusFilter,
  keywordInput,
  onDateChange,
  onStatusChange,
  onKeywordInputChange,
  onSearch,
}: BookingsFilterBarProps) {
  return (
    <FilterBar>
      <FilterDate value={date} onChange={onDateChange} />
      <FilterSelect
        value={statusFilter}
        onChange={onStatusChange}
        options={STATUS_OPTIONS}
      />
      <FilterSearch
        value={keywordInput}
        onChange={onKeywordInputChange}
        onSearch={onSearch}
        placeholder="Tên bệnh nhân hoặc mã booking..."
      />
    </FilterBar>
  );
}
