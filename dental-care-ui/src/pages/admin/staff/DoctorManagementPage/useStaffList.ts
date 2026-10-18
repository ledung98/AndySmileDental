// Hook quản lý danh sách nhân viên — fetch, filter, pagination, debounce search, actions
// Dùng ở StaffManagementBase (DoctorManagementPage + StaffManagementPage)
import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  getStaffs,
  createStaff,
  updateStaff,
  toggleActiveStaff,
  toggleLockStaff,
  uploadStaffAvatar,
} from "../../../../api/staffApi";
import { getActiveDepartments } from "../../../../api/departmentApi";
import { getErrorMessage } from "../../../../utils/errorUtils";
import type {
  StaffResponse,
  CreateStaffRequest,
  UpdateStaffRequest,
} from "../../../../api/staffApi";
import type { DepartmentResponse } from "../../../../types/department";

type StaffType = "doctor" | "receptionist";

interface UseStaffListReturn {
  // Dữ liệu danh sách
  items: StaffResponse[];
  total: number;
  loading: boolean;
  departments: DepartmentResponse[];

  // Giá trị filter hiện tại từ URL
  urlKeyword: string;
  urlPage: number;
  urlSize: number;
  urlStatus: string;
  urlDept: string;

  // Ô tìm kiếm local (debounced)
  localKeyword: string;
  setLocalKeyword: (v: string) => void;

  // Handlers thay đổi filter/pagination
  handlePageChange: (page: number) => void;
  handleSizeChange: (size: string) => void;
  handleFilterChange: (key: string, value: string) => void;

  // Actions CRUD và toggle
  handleCreate: (form: CreateStaffRequest) => Promise<boolean>;
  handleUpdate: (staffId: string, form: UpdateStaffRequest) => Promise<boolean>;
  handleToggleActive: (doc: StaffResponse) => Promise<void>;
  handleToggleLock: (doc: StaffResponse) => Promise<void>;
  handleAvatarUpload: (
    e: React.ChangeEvent<HTMLInputElement>,
    staffId: string,
    onUpdated: (updated: StaffResponse) => void
  ) => Promise<void>;

  // Reload thủ công khi cần (sau create/update)
  refetch: () => void;
}

export function useStaffList(staffType: StaffType): UseStaffListReturn {
  const [searchParams, setSearchParams] = useSearchParams();

  // Đọc filter từ URL — là nguồn sự thật duy nhất cho filter/pagination
  const urlKeyword = searchParams.get("keyword") || "";
  const urlPage = parseInt(searchParams.get("page") || "0", 10);
  const urlSize = parseInt(searchParams.get("size") || "10", 10);
  const urlStatus = searchParams.get("status") || "all";
  const urlDept = searchParams.get("departmentId") || "all";

  const isDoctor = staffType === "doctor";
  const staffTypeCode = isDoctor ? 1 : 2;
  const errorLabel = isDoctor ? "bác sĩ" : "lễ tân/thu ngân";

  const [items, setItems] = useState<StaffResponse[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [departments, setDepartments] = useState<DepartmentResponse[]>([]);

  // Ô tìm kiếm local — debounce 500ms rồi mới ghi vào URL
  const [localKeyword, setLocalKeyword] = useState(urlKeyword);

  // Đồng bộ ngược khi URL thay đổi từ bên ngoài (ví dụ browser back/forward)
  useEffect(() => {
    const t = setTimeout(() => setLocalKeyword(urlKeyword), 0);
    return () => clearTimeout(t);
  }, [urlKeyword]);

  // Debounce: sau 500ms không gõ thêm thì push keyword lên URL và reset về trang 0
  useEffect(() => {
    if (localKeyword.trim() === urlKeyword.trim()) return;
    const handler = setTimeout(() => {
      setSearchParams((prev) => {
        const trimmed = localKeyword.trim();
        if (trimmed) prev.set("keyword", trimmed);
        else prev.delete("keyword");
        prev.set("page", "0");
        return prev;
      });
    }, 500);
    return () => clearTimeout(handler);
  }, [localKeyword, urlKeyword, setSearchParams]);

  // Fetch danh sách nhân viên từ API theo filter hiện tại
  const fetchStaffs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getStaffs({
        staffType: staffTypeCode,
        fullName: urlKeyword || undefined,
        departmentId: isDoctor && urlDept !== "all" ? Number(urlDept) : undefined,
        isActive: urlStatus !== "all" ? urlStatus === "active" : undefined,
        page: urlPage,
        size: urlSize,
      });
      const data = res.data.data;
      setItems(data.content ?? []);
      setTotal(data.totalElements ?? 0);
    } catch {
      toast.error(`Không thể tải danh sách ${errorLabel}`);
    } finally {
      setLoading(false);
    }
  }, [staffTypeCode, isDoctor, urlKeyword, urlDept, urlStatus, urlPage, urlSize, errorLabel]);

  useEffect(() => {
    const t = setTimeout(() => fetchStaffs(), 0);
    return () => clearTimeout(t);
  }, [fetchStaffs]);

  // Lấy danh sách khoa active — gọi 1 lần lúc mount, chỉ cần cho tab bác sĩ
  useEffect(() => {
    getActiveDepartments()
      .then((res) => setDepartments(res.data.data.content ?? []))
      .catch(() => toast.error("Không thể tải danh sách khoa"));
  }, []);

  // Handlers thay đổi filter và pagination — đều ghi vào URL
  const totalPages = Math.ceil(total / urlSize);

  const handlePageChange = (page: number) => {
    if (page < 0 || page >= totalPages) return;
    setSearchParams((prev) => { prev.set("page", page.toString()); return prev; });
  };

  const handleSizeChange = (size: string) => {
    setSearchParams((prev) => { prev.set("size", size); prev.set("page", "0"); return prev; });
  };

  const handleFilterChange = (key: string, value: string) => {
    setSearchParams((prev) => {
      if (value === "all") prev.delete(key);
      else prev.set(key, value);
      prev.set("page", "0");
      return prev;
    });
  };

  // Tạo mới nhân viên — trả về true nếu thành công để component đóng modal
  const handleCreate = async (form: CreateStaffRequest): Promise<boolean> => {
    try {
      await createStaff(form);
      toast.success(isDoctor ? "Tạo bác sĩ thành công" : "Tạo lễ tân/thu ngân thành công");
      fetchStaffs();
      return true;
    } catch (err) {
      toast.error(getErrorMessage(err, isDoctor ? "Tạo bác sĩ thất bại" : "Tạo lễ tân/thu ngân thất bại"));
      return false;
    }
  };

  // Cập nhật thông tin nhân viên — xoá identityNumber trước khi gửi vì BE không nhận
  const handleUpdate = async (staffId: string, form: UpdateStaffRequest): Promise<boolean> => {
    try {
      const payload = { ...form } as Record<string, unknown>;
      delete payload.identityNumber;
      await updateStaff(staffId, payload as unknown as UpdateStaffRequest);
      toast.success("Cập nhật thông tin thành công");
      fetchStaffs();
      return true;
    } catch (err) {
      const msg = getErrorMessage(err, "Cập nhật dữ liệu thất bại");
      if (
        msg.toLowerCase().includes("identity") ||
        msg.includes("cccd") ||
        msg.includes("exists")
      ) {
        toast.error("Số căn cước công dân (CCCD) này đã tồn tại trên hệ thống. Vui lòng kiểm tra lại!");
      } else {
        toast.error(msg);
      }
      return false;
    }
  };

  // Kích hoạt hoặc vô hiệu hoá nhân viên
  const handleToggleActive = async (doc: StaffResponse): Promise<void> => {
    try {
      await toggleActiveStaff(doc.staffId);
      toast.success(doc.active ? "Đã vô hiệu hoá nhân viên" : "Đã kích hoạt nhân viên");
      fetchStaffs();
    } catch (err) {
      toast.error(getErrorMessage(err, "Thao tác thất bại"));
    }
  };

  // Khoá hoặc mở khoá tài khoản đăng nhập
  const handleToggleLock = async (doc: StaffResponse): Promise<void> => {
    try {
      await toggleLockStaff(doc.staffId);
      toast.success(doc.accountLocked ? "Đã mở khoá tài khoản" : "Đã khoá tài khoản");
      fetchStaffs();
    } catch (err) {
      toast.error(getErrorMessage(err, "Thao tác thất bại"));
    }
  };

  // Upload avatar hộ cho nhân viên — validate file, gọi API, trả kết quả qua callback
  const handleAvatarUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    staffId: string,
    onUpdated: (updated: StaffResponse) => void
  ): Promise<void> => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(file.type)) {
      toast.warning("Chỉ chấp nhận file ảnh định dạng jpg, png hoặc webp.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.warning("Kích thước ảnh tối đa 5MB.");
      return;
    }
    try {
      const res = await uploadStaffAvatar(staffId, file);
      onUpdated(res.data.data);
      toast.success("Cập nhật ảnh đại diện thành công");
      fetchStaffs();
    } catch (err) {
      toast.error(getErrorMessage(err, "Upload ảnh đại diện thất bại"));
    } finally {
      e.target.value = "";
    }
  };

  return {
    items,
    total,
    loading,
    departments,
    urlKeyword,
    urlPage,
    urlSize,
    urlStatus,
    urlDept,
    localKeyword,
    setLocalKeyword,
    handlePageChange,
    handleSizeChange,
    handleFilterChange,
    handleCreate,
    handleUpdate,
    handleToggleActive,
    handleToggleLock,
    handleAvatarUpload,
    refetch: fetchStaffs,
  };
}
