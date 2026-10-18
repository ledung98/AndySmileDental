// Filter bar trang phòng khám — tìm theo tên, lọc theo khoa
import FilterBar, { FilterSearch, FilterSelect } from "../../../../components/ui/FilterBar";
import type { DepartmentResponse } from "../../../../types/department";

interface RoomFilterBarProps {
  keyword: string;
  filterDeptId: number | "";
  departments: DepartmentResponse[];
  onKeywordChange: (v: string) => void;
  onSearch?: () => void;
  onDeptChange: (v: number | "") => void;
}

export default function RoomFilterBar({
  keyword,
  filterDeptId,
  departments,
  onKeywordChange,
  onSearch,
  onDeptChange,
}: RoomFilterBarProps) {
  const deptOptions = [
    { value: "", label: "Tất cả khoa" },
    ...departments.map((d) => ({
      value: d.departmentId,
      label: d.departmentName,
    })),
  ];

  return (
    <FilterBar>
      <FilterSearch
        value={keyword}
        onChange={onKeywordChange}
        onSearch={onSearch}
        placeholder="Tìm tên phòng..."
      />
      <FilterSelect
        value={filterDeptId}
        onChange={(v) => onDeptChange(v !== "" ? Number(v) : "")}
        options={deptOptions}
      />
    </FilterBar>
  );
}
