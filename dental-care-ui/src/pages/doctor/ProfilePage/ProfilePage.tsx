// Trang hồ sơ cá nhân bác sĩ: xem và chỉnh sửa thông tin hiển thị công khai
import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { UserX } from "lucide-react";
import {
  getMyDoctorProfile, updateMyDoctorProfile,
  uploadMyDoctorAvatar, uploadMyDoctorCover,
  getDoctorTaskList, getMyScheduleByMonth,
} from "../../../api/doctorApi";
import type { StaffResponse, UpdateDoctorProfileRequest, DoctorScheduleResponse } from "../../../types/doctor";
import type { BookingTaskResponse } from "../../../api/doctorBookingApi";
import { getErrorMessage } from "../../../utils/errorUtils";
import { getCurrentWeekDays } from "./profileUtils";
import ProfileHeader from "./ProfileHeader";
import ProfileEditForm from "./ProfileEditForm";
import ProfileInfoPanel from "./ProfileInfoPanel";
import ProfileContentPanel from "./ProfileContentPanel";
import useAutoLoad from "../../../hooks/useAutoLoad";

// Skeleton đơn giản dùng khi đang tải lần đầu
function Skeleton({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-neutral-100 ${className ?? ""}`} />;
}

export default function ProfilePage() {
  const navigate = useNavigate();
  const [profile, setProfile]               = useState<StaffResponse | null>(null);
  const [recentBookings, setRecentBookings] = useState<BookingTaskResponse[]>([]);
  const [weekSlots, setWeekSlots]           = useState<DoctorScheduleResponse[]>([]);
  const [loading, setLoading]               = useState(true);
  const [notFound, setNotFound]             = useState(false);
  const [isEditing, setIsEditing]           = useState(false);
  const [saving, setSaving]                 = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingCover, setUploadingCover]   = useState(false);
  const [uploadingCert, setUploadingCert]     = useState(false);
  const [deletingCertId, setDeletingCertId]   = useState<string | null>(null);

  const [form, setForm] = useState<UpdateDoctorProfileRequest>({
    avatarUrl: "", coverImageUrl: "", bio: "", education: "",
    certifications: "", futureDirection: "", specialization: "", experienceYears: 0,
  });

  // Tải song song: profile + 5 booking gần nhất + slot lịch tháng hiện tại
  const loadAll = useCallback(async () => {
    setLoading(true);
    setNotFound(false);
    try {
      const now = new Date();
      const [profileRes, bookingRes, scheduleRes] = await Promise.all([
        getMyDoctorProfile(),
        getDoctorTaskList({ size: 5, page: 0 }),
        getMyScheduleByMonth(now.getFullYear(), now.getMonth() + 1),
      ]);
      const p = profileRes.data.data;
      if (!p) { setNotFound(true); return; }
      setProfile(p);
      setForm({
        avatarUrl: p.avatarUrl ?? "", coverImageUrl: p.coverImageUrl ?? "",
        bio: p.bio ?? "", specialization: p.specialization ?? "",
        experienceYears: p.experienceYears ?? 0,
      });
      setRecentBookings(bookingRes.data.data.content ?? []);
      // Lọc slot tuần này đã được Admin duyệt (confirmStatus=2)
      const weekDays = getCurrentWeekDays();
      setWeekSlots((scheduleRes.data.data ?? []).filter(
        (s) => weekDays.includes(s.workDate) && s.confirmStatus === 2
      ));
    } catch (err) {
      toast.error(getErrorMessage(err, "Không tải được dữ liệu hồ sơ."));
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useAutoLoad(loadAll);

  // Mở form chỉnh sửa, điền đầy đủ tất cả field từ profile hiện tại
  function handleStartEdit() {
    if (!profile) return;
    setForm({
      avatarUrl: profile.avatarUrl ?? "", coverImageUrl: profile.coverImageUrl ?? "",
      bio: profile.bio ?? "", education: profile.education ?? "",
      certifications: profile.certifications ?? "", futureDirection: profile.futureDirection ?? "",
      specialization: profile.specialization ?? "", experienceYears: profile.experienceYears ?? 0,
    });
    setIsEditing(true);
  }

  // Lưu hồ sơ — validate năm kinh nghiệm trước khi gọi API
  async function handleSave() {
    if (form.experienceYears !== undefined && (form.experienceYears < 0 || form.experienceYears > 60)) {
      toast.warning("Số năm kinh nghiệm phải trong khoảng 0–60.");
      return;
    }
    setSaving(true);
    try {
      const res = await updateMyDoctorProfile({
        avatarUrl: form.avatarUrl?.trim() || undefined,
        coverImageUrl: form.coverImageUrl?.trim() || undefined,
        bio: form.bio?.trim() || undefined,
        education: form.education?.trim() || undefined,
        certifications: form.certifications?.trim() || undefined,
        futureDirection: form.futureDirection?.trim() || undefined,
        specialization: form.specialization?.trim() || undefined,
        experienceYears: form.experienceYears,
      });
      setProfile(res.data.data);
      toast.success("Cập nhật hồ sơ thành công.");
      setIsEditing(false);
    } catch (err) {
      toast.error(getErrorMessage(err, "Cập nhật hồ sơ thất bại."));
    } finally {
      setSaving(false);
    }
  }

  // Upload avatar — cập nhật tức thì, không cần nhấn Lưu
  async function handleAvatarFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(file.type)) {
      toast.warning("Chỉ chấp nhận file ảnh định dạng jpg, png hoặc webp.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) { toast.warning("Kích thước ảnh tối đa 5MB."); return; }
    setUploadingAvatar(true);
    try {
      const res = await uploadMyDoctorAvatar(file);
      setProfile(res.data.data);
      setForm((f) => ({ ...f, avatarUrl: res.data.data.avatarUrl ?? "" }));
      toast.success("Cập nhật ảnh đại diện thành công.");
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể tải ảnh đại diện lên."));
    } finally {
      setUploadingAvatar(false);
      e.target.value = "";
    }
  }

  // Upload ảnh bìa — cập nhật tức thì, không cần nhấn Lưu
  async function handleCoverFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(file.type)) {
      toast.warning("Chỉ chấp nhận file ảnh định dạng jpg, png hoặc webp.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) { toast.warning("Ảnh tối đa 5MB."); return; }
    setUploadingCover(true);
    try {
      const res = await uploadMyDoctorCover(file);
      setProfile(res.data.data);
      setForm((f) => ({ ...f, coverImageUrl: res.data.data.coverImageUrl ?? "" }));
      toast.success("Cập nhật ảnh bìa thành công.");
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể tải ảnh bìa lên."));
    } finally {
      setUploadingCover(false);
      e.target.value = "";
    }
  }

  if (loading) {
    return (
      <div className="space-y-3 max-w-5xl mx-auto">
        <Skeleton className="h-36 w-full" />
        <Skeleton className="h-20 w-full" />
        <div className="grid grid-cols-3 gap-3">
          <Skeleton className="h-20" /><Skeleton className="h-20" /><Skeleton className="h-20" />
        </div>
        <div className="grid gap-3" style={{ gridTemplateColumns: "220px 1fr" }}>
          <div className="space-y-3"><Skeleton className="h-52" /><Skeleton className="h-52" /></div>
          <div className="space-y-3"><Skeleton className="h-40" /><Skeleton className="h-56" /></div>
        </div>
      </div>
    );
  }

  // Empty state chuẩn thay vì text thuần
  if (notFound || !profile) {
    return (
      <div className="max-w-5xl mx-auto p-4">
        <div className="rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 py-16 text-center">
          <div className="w-12 h-12 rounded-full bg-neutral-100 flex items-center justify-center mx-auto mb-4">
            <UserX size={22} className="text-neutral-400" />
          </div>
          <p className="text-sm font-medium text-neutral-600">Không tìm thấy hồ sơ cá nhân</p>
          <p className="text-xs text-neutral-400 mt-1">Hồ sơ chưa được tạo hoặc đã xảy ra lỗi khi tải.</p>
          <div className="flex justify-center gap-2 mt-4">
            <button className="btn btn-secondary text-xs" onClick={loadAll}>Thử lại</button>
            <button className="btn btn-primary text-xs" onClick={() => navigate("/doctor/dashboard")}>
              Về Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto p-4 space-y-3">
      <ProfileHeader
        profile={profile}
        isEditing={isEditing}
        uploadingAvatar={uploadingAvatar}
        uploadingCover={uploadingCover}
        onStartEdit={handleStartEdit}
        onCancelEdit={() => setIsEditing(false)}
        onAvatarFileChange={handleAvatarFileChange}
        onCoverFileChange={handleCoverFileChange}
      />

      {isEditing && (
        <ProfileEditForm
          profile={profile}
          form={form}
          saving={saving}
          uploadingCert={uploadingCert}
          deletingCertId={deletingCertId}
          onFormChange={setForm}
          onProfileUpdate={setProfile}
          onUploadingCertChange={setUploadingCert}
          onDeletingCertIdChange={setDeletingCertId}
          onSave={handleSave}
          onCancel={() => setIsEditing(false)}
        />
      )}

      <div className="grid gap-3" style={{ gridTemplateColumns: "220px 1fr" }}>
        <ProfileInfoPanel profile={profile} weekSlots={weekSlots} />
        <ProfileContentPanel profile={profile} recentBookings={recentBookings} />
      </div>
    </div>
  );
}
