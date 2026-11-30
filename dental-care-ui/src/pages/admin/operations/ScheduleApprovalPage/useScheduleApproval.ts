// Hook quản lý toàn bộ state và logic cho trang duyệt lịch bác sĩ
import { useState, useCallback, useEffect, useRef, startTransition } from "react";
import { toast } from "sonner";
import {
  getPendingSchedules,
  approveSchedule,
  bulkApproveSchedules,
  bulkRejectSchedules,
  rejectSchedule,
} from "../../../../api/scheduleApi";
import { getActiveDepartments } from "../../../../api/departmentApi";
import type { DoctorScheduleResponse } from "../../../../types/schedule";
import type { DepartmentResponse } from "../../../../types/department";
import { runAfterEffect } from "../../../../hooks/useAutoLoad";

export const PAGE_SIZE_OPTIONS = [10, 20, 50] as const;

export function useScheduleApproval() {
  const [schedules, setSchedules] = useState<DoctorScheduleResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState<number>(10);

  // Filter ngày làm việc và khoa
  const [filterDate, setFilterDate] = useState("");
  const [filterDeptId, setFilterDeptId] = useState("all");
  const [departments, setDepartments] = useState<DepartmentResponse[]>([]);

  // Toggle xem lịch quá hạn
  const [expiredOnly, setExpiredOnly] = useState(false);

  // Tập hợp ID đang được tick chọn — bao gồm cả ID xuyên trang khi user bấm "chọn tất cả"
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Flag "đã chọn tất cả xuyên trang" — true sau khi user xác nhận chọn all totalElements
  const [selectAllCrossPage, setSelectAllCrossPage] = useState(false);

  // State modal từ chối
  const [rejectTarget, setRejectTarget] = useState<DoctorScheduleResponse | null>(null);
  const [showBulkReject, setShowBulkReject] = useState(false);

  // State submitting
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [rejectSubmitting, setRejectSubmitting] = useState(false);
  const [bulkSubmitting, setBulkSubmitting] = useState(false);
  const [fetchingAllIds, setFetchingAllIds] = useState(false);

  // isInitialLoad = true khi chưa có data lần nào (skeleton), false từ lần 2 trở đi (mờ rows cũ)
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const latestRequestRef = useRef(0);

  // Tải danh sách lịch chờ duyệt
  const loadData = useCallback(
    (p: number, size: number, date: string, deptId: string, expired: boolean) => {
      const requestId = latestRequestRef.current + 1;
      latestRequestRef.current = requestId;
      startTransition(() => setLoading(true));
      setLoadError(null);
      getPendingSchedules(
        p,
        size,
        date || undefined,
        deptId !== "all" ? Number(deptId) : undefined,
        expired,
      )
        .then((res) => {
          if (requestId !== latestRequestRef.current) return;
          setSchedules(res.content);
          setTotalElements(res.totalElements);
          setTotalPages(res.totalPages);
          setIsInitialLoad(false);
          // Reset chọn khi load lại
          setSelectedIds(new Set());
          setSelectAllCrossPage(false);
        })
        .catch(() => {
          if (requestId !== latestRequestRef.current) return;
          setLoadError("Không thể tải danh sách lịch chờ duyệt.");
        })
        .finally(() => {
          if (requestId === latestRequestRef.current) setLoading(false);
        });
    },
    [],
  );

  useEffect(
    () => runAfterEffect(() => loadData(page, pageSize, filterDate, filterDeptId, expiredOnly)),
    [page, pageSize, filterDate, filterDeptId, expiredOnly, loadData],
  );

  // Lấy danh sách khoa active — chỉ gọi 1 lần lúc mount
  useEffect(() => {
    getActiveDepartments()
      .then((res) => setDepartments(res.data.data.content ?? []))
      .catch(() => toast.error("Không thể tải danh sách khoa"));
  }, []);

  // Đổi filter — reset về trang 0
  const handleDateChange = (value: string) => {
    setFilterDate(value);
    setPage(0);
  };

  const handleDeptChange = (value: string) => {
    setFilterDeptId(value);
    setPage(0);
  };

  const handleToggleExpired = () => {
    setExpiredOnly((prev) => !prev);
    setFilterDate("");
    setPage(0);
  };

  const handleClearFilter = () => {
    setFilterDate("");
    setFilterDeptId("all");
    setPage(0);
  };

  const retryLoad = () => {
    loadData(page, pageSize, filterDate, filterDeptId, expiredOnly);
  };

  // Đổi số dòng/trang — reset về trang 0
  const handlePageSizeChange = (newSize: number) => {
    setPageSize(newSize);
    setPage(0);
  };

  // Tick / bỏ tick 1 dòng
  const toggleSelect = (id: string) => {
    setSelectAllCrossPage(false);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Trạng thái checkbox header
  const allPageSelected =
    schedules.length > 0 && schedules.every((s) => selectedIds.has(s.doctorScheduleId));

  // Tick header: chọn/bỏ tất cả dòng trên trang hiện tại
  const toggleSelectAll = () => {
    setSelectAllCrossPage(false);
    if (allPageSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(schedules.map((s) => s.doctorScheduleId)));
    }
  };

  // Banner "chọn tất cả xuyên trang": fetch hết ID theo filter hiện tại rồi merge
  const handleSelectAllCrossPage = async () => {
    setFetchingAllIds(true);
    try {
      const res = await getPendingSchedules(
        0,
        totalElements || 1000,
        filterDate || undefined,
        filterDeptId !== "all" ? Number(filterDeptId) : undefined,
        expiredOnly,
      );
      const allIds = new Set(res.content.map((s) => s.doctorScheduleId));
      setSelectedIds(allIds);
      setSelectAllCrossPage(true);
    } catch {
      toast.error("Không thể tải toàn bộ ID lịch, vui lòng thử lại.");
    } finally {
      setFetchingAllIds(false);
    }
  };

  // Duyệt 1 lịch
  const handleApprove = async (scheduleId: string) => {
    setApprovingId(scheduleId);
    try {
      await approveSchedule(scheduleId);
      toast.success("Đã duyệt lịch thành công.");
      loadData(page, pageSize, filterDate, filterDeptId, expiredOnly);
    } catch {
      toast.error("Duyệt lịch thất bại, vui lòng thử lại.");
    } finally {
      setApprovingId(null);
    }
  };

  // Duyệt hàng loạt
  const handleBulkApprove = async () => {
    if (selectedIds.size === 0) return;
    setBulkSubmitting(true);
    try {
      const result = await bulkApproveSchedules(Array.from(selectedIds));
      if (result.failCount > 0) {
        toast.warning(
          `Đã duyệt ${result.successCount} lịch, ${result.failCount} lịch bị lỗi.`,
        );
      } else {
        toast.success(`Đã duyệt thành công ${result.successCount} lịch.`);
      }
      loadData(page, pageSize, filterDate, filterDeptId, expiredOnly);
    } catch {
      toast.error("Duyệt hàng loạt thất bại, vui lòng thử lại.");
    } finally {
      setBulkSubmitting(false);
    }
  };

  // Từ chối 1 lịch
  const handleReject = async (reason: string) => {
    if (!rejectTarget) return;
    setRejectSubmitting(true);
    try {
      await rejectSchedule(rejectTarget.doctorScheduleId, { rejectReason: reason });
      toast.success("Đã từ chối lịch.");
      setRejectTarget(null);
      loadData(page, pageSize, filterDate, filterDeptId, expiredOnly);
    } catch {
      toast.error("Từ chối thất bại, vui lòng thử lại.");
    } finally {
      setRejectSubmitting(false);
    }
  };

  // Từ chối hàng loạt
  const handleBulkReject = async (reason: string) => {
    if (selectedIds.size === 0) return;
    setRejectSubmitting(true);
    try {
      const result = await bulkRejectSchedules(Array.from(selectedIds), reason);
      if (result.failCount > 0) {
        toast.warning(
          `Đã từ chối ${result.successCount} lịch, ${result.failCount} lịch bị lỗi.`,
        );
      } else {
        toast.success(`Đã từ chối thành công ${result.successCount} lịch.`);
      }
      setShowBulkReject(false);
      loadData(page, pageSize, filterDate, filterDeptId, expiredOnly);
    } catch {
      toast.error("Từ chối hàng loạt thất bại, vui lòng thử lại.");
    } finally {
      setRejectSubmitting(false);
    }
  };

  return {
    // Data
    schedules,
    loading,
    isInitialLoad,
    loadError,
    totalElements,
    totalPages,
    departments,
    // Pagination
    page,
    setPage,
    pageSize,
    handlePageSizeChange,
    // Filter
    filterDate,
    filterDeptId,
    expiredOnly,
    handleDateChange,
    handleDeptChange,
    handleToggleExpired,
    handleClearFilter,
    retryLoad,
    // Selection
    selectedIds,
    selectAllCrossPage,
    allPageSelected,
    toggleSelect,
    toggleSelectAll,
    handleSelectAllCrossPage,
    fetchingAllIds,
    clearSelection: () => {
      setSelectedIds(new Set());
      setSelectAllCrossPage(false);
    },
    // Actions
    approvingId,
    rejectSubmitting,
    bulkSubmitting,
    handleApprove,
    handleBulkApprove,
    handleReject,
    handleBulkReject,
    // Modal state
    rejectTarget,
    setRejectTarget,
    showBulkReject,
    setShowBulkReject,
  };
}
