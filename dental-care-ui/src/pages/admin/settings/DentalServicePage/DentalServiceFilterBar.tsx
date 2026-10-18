// Filter bar trang dịch vụ — tìm theo tên, lọc theo khoa và loại dịch vụ
import FilterBar, { FilterSearch, FilterSelect } from "../../../../components/ui/FilterBar";
import { SERVICE_TYPE_LABELS } from "../../../../types/dentalService";
import type { DepartmentResponse } from "../../../../types/department";

interface DentalServiceFilterBarProps {
  keyword: string;
  filterDeptId: number | "";
  filterType: number | "";
  departments: DepartmentResponse[];
  onKeywordChange: (v: string) => void;
  onSearch?: () => void;
  onDeptChange: (v: number | "") => void;
  onTypeChange: (v: number | "") => void;
}

export default function DentalServiceFilterBar({
  keyword,
  filterDeptId,
  filterType,
  departments,
  onKeywordChange,
  onSearch,
  onDeptChange,
  onTypeChange,
}: DentalServiceFilterBarProps) {
  const deptOptions = [
    { value: "", label: "Tất cả khoa" },
    ...departments.map((d) => ({
      value: d.departmentId,
      label: d.departmentName,
    })),
  ];

  const typeOptions = [
    { value: "", label: "Tất cả loại" },
    ...Object.entries(SERVICE_TYPE_LABELS).map(([k, v]) => ({
      value: Number(k),
      label: v,
    })),
  ];

  return (
    <FilterBar>
      <FilterSearch
        value={keyword}
        onChange={onKeywordChange}
        onSearch={onSearch}
        placeholder="Tìm tên dịch vụ..."
      />
      <FilterSelect
        value={filterDeptId}
        onChange={(v) => onDeptChange(v !== "" ? Number(v) : "")}
        options={deptOptions}
      />
      <FilterSelect
        value={filterType}
        onChange={(v) => onTypeChange(v !== "" ? Number(v) : "")}
        options={typeOptions}
      />
    </FilterBar>
  );
}
