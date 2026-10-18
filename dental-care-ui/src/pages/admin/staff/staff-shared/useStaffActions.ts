// Hook xử lý các hành động trên nhân viên: cập nhật, upload avatar, khoá/mở khoá, kích hoạt/vô hiệu hoá
// Dùng ở AdminDoctorDetailPage — tách action logic ra khỏi component
import { useState } from "react";
import { toast } from "sonner";
import {
  updateStaff,
  uploadStaffAvatar,
  toggleLockStaff,
  toggleActiveStaff,
} from "../../../../api/staffApi";
import type { UpdateStaffRequest, StaffResponse } from "../../../../api/staffApi";
import { getErrorMessage } from "../../../../utils/errorUtils";

interface UseStaffActionsOptions {
  staffId: string | undefined;
  // Gọi lại để reload data sau khi action thành công
  onSuccess: () => void;
  // Cho phép cập nhật doctor state trực tiếp sau upload avatar
  setDoctor: React.Dispatch<React.SetStateAction<StaffResponse | null>>;
}

export function useStaffActions({ staffId, onSuccess, setDoctor }: UseStaffActionsOptions) {
  const [submittingEdit, setSubmittingEdit] = useState(false);
  const [submittingLock, setSubmittingLock] = useState(false);
  const [submittingActive, setSubmittingActive] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Gửi form cập nhật thông tin bác sĩ — xoá identityNumber trước khi gửi vì BE không nhận
  const handleUpdate = async (form: UpdateStaffRequest): Promise<boolean> => {
    if (!staffId) return false;
    setSubmittingEdit(true);
    try {
      const payload = { ...form } as Record<string, unknown>;
      delete payload.identityNumber;
      await updateStaff(staffId, payload as unknown as UpdateStaffRequest);
      toast.success("Cập nhật thông tin thành công");
      onSuccess();
      return true;
    } catch (err) {
      const msg = getErrorMessage(err, "Cập nhật thất bại");
      if (
        msg.toLowerCase().includes("identity") ||
        msg.includes("cccd") ||
        msg.includes("exists")
      ) {
        toast.error("Số CCCD này đã tồn tại trong hệ thống. Vui lòng kiểm tra lại!");
      } else {
        toast.error(msg);
      }
      return false;
    } finally {
      setSubmittingEdit(false);
    }
  };

  // Upload avatar cho bác sĩ — validate file trước, cập nhật doctor state ngay sau khi xong
  const handleAvatarUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ): Promise<void> => {
    const file = e.target.files?.[0];
    if (!file || !staffId) return;
    if (!["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(file.type)) {
      toast.warning("Chỉ chấp nhận file ảnh định dạng jpg, png hoặc webp.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.warning("Kích thước ảnh tối đa 5MB.");
      return;
    }
    setUploadingAvatar(true);
    try {
      const res = await uploadStaffAvatar(staffId, file);
      setDoctor(res.data.data);
      toast.success("Cập nhật ảnh đại diện thành công");
    } catch (err) {
      toast.error(getErrorMessage(err, "Upload ảnh thất bại"));
    } finally {
      setUploadingAvatar(false);
      e.target.value = "";
    }
  };

  // Khoá hoặc mở khoá tài khoản đăng nhập của bác sĩ
  const handleLockToggle = async (isCurrentlyLocked: boolean): Promise<boolean> => {
    if (!staffId) return false;
    setSubmittingLock(true);
    try {
      await toggleLockStaff(staffId);
      toast.success(isCurrentlyLocked ? "Đã mở khoá tài khoản" : "Đã khoá tài khoản");
      onSuccess();
      return true;
    } catch (err) {
      toast.error(getErrorMessage(err, "Thao tác thất bại"));
      return false;
    } finally {
      setSubmittingLock(false);
    }
  };

  // Kích hoạt hoặc vô hiệu hoá nhân viên
  const handleActiveToggle = async (isCurrentlyActive: boolean): Promise<boolean> => {
    if (!staffId) return false;
    setSubmittingActive(true);
    try {
      await toggleActiveStaff(staffId);
      toast.success(isCurrentlyActive ? "Đã vô hiệu hoá bác sĩ" : "Đã kích hoạt bác sĩ");
      onSuccess();
      return true;
    } catch (err) {
      toast.error(getErrorMessage(err, "Thao tác thất bại"));
      return false;
    } finally {
      setSubmittingActive(false);
    }
  };

  return {
    submittingEdit,
    submittingLock,
    submittingActive,
    uploadingAvatar,
    handleUpdate,
    handleAvatarUpload,
    handleLockToggle,
    handleActiveToggle,
  };
}
