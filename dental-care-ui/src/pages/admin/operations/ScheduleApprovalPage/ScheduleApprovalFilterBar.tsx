// Filter bar của trang phê duyệt lịch — lọc theo ngày, khoa, và chế độ xem lịch quá hạn
import FilterBar, { FilterDate, FilterSelect, FilterAction } from "../../../../components/ui/FilterBar";
import type { DepartmentResponse } from "../../../../types/department";

const currentDate = new Date();
const previousDate = new Date(currentDate);
previousDate.setDate(previousDate.getDate() - 1);
const TODAY = currentDate.toLocaleDateString("sv-SE");
const YESTERDAY = previousDate.toLocaleDateString("sv-SE");

interface ScheduleApprovalFilterBarProps {
  filterDate: string;
  filterDeptId: string;
  expiredOnly: boolean;
  departments: DepartmentResponse[];
  onDateChange: (value: string) => void;
  onDeptChange: (value: string) => void;
  onClearFilter: () => void;
  onToggleExpired: () => void;
}

export default function ScheduleApprovalFilterBar({
  filterDate,
  filterDeptId,
  expiredOnly,
  departments,
  onDateChange,
  onDeptChange,
  onClearFilter,
  onToggleExpired,
}: ScheduleApprovalFilterBarProps) {
  const deptOptions = [
    { value: "all", label: "Tất cả khoa ban" },
    ...departments.map((d) => ({
      value: d.departmentId.toString(),
      label: d.departmentName,
    })),
  ];

  return (
    <FilterBar>
      <FilterDate
        value={filterDate}
        onChange={onDateChange}
        label="Ngày làm việc"
        min={expiredOnly ? undefined : TODAY}
        max={expiredOnly ? YESTERDAY : undefined}
      />

      <FilterSelect
        value={filterDeptId}
        onChange={onDeptChange}
        options={deptOptions}
      />

      {(filterDate || filterDeptId !== "all") && (
      <FilterAction label="Khôi phục bộ lọc" onClick={onClearFilter} />
      )}

      {/* Toggle chế độ xem lịch quá hạn */}
      <button
        onClick={onToggleExpired}
        className={`btn text-xs py-1.5 px-3 shrink-0 whitespace-nowrap transition-colors ${
          expiredOnly
            ? "btn-primary"
            : "btn-secondary hover:!bg-danger-soft hover:!text-danger hover:!border-danger/25"
        }`}
      >
        {expiredOnly ? "← Xem lịch chờ duyệt" : "Xem lịch quá hạn"}
      </button>
    </FilterBar>
  );
}
