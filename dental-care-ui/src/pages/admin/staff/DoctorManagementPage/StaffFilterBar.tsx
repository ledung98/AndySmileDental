// Filter bar cho trang danh sách nhân viên — search, filter trạng thái, filter khoa
import FilterBar, { FilterSearch, FilterSelect } from "../../../../components/ui/FilterBar";
import type { DepartmentResponse } from "../../../../types/department";

interface StaffFilterBarProps {
  isDoctor: boolean;
  localKeyword: string;
  urlStatus: string;
  urlDept: string;
  departments: DepartmentResponse[];
  onKeywordChange: (v: string) => void;
  onSearch: (v: string) => void;
  onStatusChange: (v: string) => void;
  onDeptChange: (v: string) => void;
}

const STATUS_OPTIONS = [
  { value: "all", label: "Tất cả trạng thái" },
  { value: "active", label: "Đang hoạt động" },
  { value: "inactive", label: "Vô hiệu hóa" },
];

export default function StaffFilterBar({
  isDoctor,
  localKeyword,
  urlStatus,
  urlDept,
  departments,
  onKeywordChange,
  onSearch,
  onStatusChange,
  onDeptChange,
}: StaffFilterBarProps) {
  const deptOptions = [
    { value: "all", label: "Tất cả khoa ban" },
    ...departments.map((d) => ({
      value: d.departmentId.toString(),
      label: d.departmentName,
    })),
  ];

  return (
    <FilterBar>
      <FilterSearch
        value={localKeyword}
        onChange={onKeywordChange}
        onSearch={() => onSearch(localKeyword.trim())}
        placeholder={isDoctor ? "Tìm tên bác sĩ..." : "Tìm tên lễ tân/thu ngân..."}
      />
      <FilterSelect
        value={urlStatus}
        onChange={onStatusChange}
        options={STATUS_OPTIONS}
      />
      {isDoctor && (
        <FilterSelect
          value={urlDept}
          onChange={onDeptChange}
          options={deptOptions}
        />
      )}
    </FilterBar>
  );
}
