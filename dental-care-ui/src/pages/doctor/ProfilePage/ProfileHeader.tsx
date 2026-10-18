// Header hồ sơ bác sĩ: cover image, avatar, tên, badges học vị và nút chỉnh sửa
import { Camera } from "lucide-react";
import type { StaffResponse } from "../../../types/doctor";
import { DEGREE_LABEL, getInitials } from "./profileUtils";

interface ProfileHeaderProps {
  profile: StaffResponse;
  isEditing: boolean;
  uploadingAvatar: boolean;
  uploadingCover: boolean;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onAvatarFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onCoverFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export default function ProfileHeader({
  profile,
  isEditing,
  uploadingAvatar,
  uploadingCover,
  onStartEdit,
  onCancelEdit,
  onAvatarFileChange,
  onCoverFileChange,
}: ProfileHeaderProps) {
  const badges: { label: string; cls: string }[] = [];
  if (profile.headOfDepartment)
    badges.push({ label: "Trưởng khoa", cls: "badge badge-success" });
  if (profile.degree !== null && profile.degree !== undefined)
    badges.push({ label: DEGREE_LABEL[profile.degree] ?? "", cls: "badge badge-warning" });
  if (profile.specialization)
    badges.push({ label: profile.specialization, cls: "badge badge-warning" });

  const hasCover = !!profile.coverImageUrl;

  return (
    <div className="rounded-2xl overflow-hidden border border-neutral-200"
      style={{ background: "var(--surface-bg, white)" }}>

      {/* Cover — click để đổi ảnh khi đang edit, overlay camera icon hướng dẫn */}
      <label className={isEditing ? "cursor-pointer block relative group" : "block relative"}>
        <div
          className={`h-36 ${!hasCover ? "bg-gradient-to-r from-dental-600 to-dental-800" : ""}`}
          style={hasCover ? {
            backgroundImage: `url(${profile.coverImageUrl})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
          } : undefined}
        />
        {isEditing && (
          <>
            <div className="absolute inset-0 bg-neutral-950/30 flex flex-col items-center justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <Camera size={22} className="text-white" />
              <span className="text-white text-xs font-medium">Đổi ảnh bìa</span>
            </div>
            <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
              disabled={uploadingCover} onChange={onCoverFileChange} />
          </>
        )}
      </label>

      <div className="bg-surface-raised px-5 pb-4 relative">
        {/* Avatar overlap */}
        <div className="absolute -top-9 left-5">
          <label className={isEditing ? "cursor-pointer relative group block" : "block"}>
            {profile.avatarUrl ? (
              <img src={profile.avatarUrl} alt={profile.fullName}
                style={{ border: "3px solid var(--color-surface-raised)" }}
                className="w-16 h-16 rounded-full object-cover" />
            ) : (
              <div className="w-16 h-16 rounded-full flex items-center justify-center text-2xl font-medium bg-dental-50 text-dental-700"
                style={{ border: "3px solid var(--color-surface-raised)" }}>
                {getInitials(profile.fullName)}
              </div>
            )}
            {/* Overlay hướng dẫn đổi avatar */}
            {isEditing && (
              <div className="absolute inset-0 rounded-full bg-neutral-950/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <Camera size={16} className="text-white" />
              </div>
            )}
            {isEditing && (
              <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
                disabled={uploadingAvatar} onChange={onAvatarFileChange} />
            )}
          </label>
        </div>

        <div className="pt-12 flex items-start justify-between gap-3">
          <div>
            <div className="text-lg font-medium text-neutral-800">
              {profile.fullName}
            </div>
            <div className="text-sm text-neutral-500 mt-0.5">
              {profile.departmentName ?? "Chưa phân khoa"}
              {profile.experienceYears ? ` · ${profile.experienceYears} năm kinh nghiệm` : ""}
            </div>
            {badges.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {badges.map((b) => <span key={b.label} className={b.cls}>{b.label}</span>)}
              </div>
            )}
          </div>
          <button
            className={isEditing ? "btn btn-secondary shrink-0" : "btn btn-primary shrink-0"}
            onClick={isEditing ? onCancelEdit : onStartEdit}
          >
            {isEditing ? "Huỷ chỉnh sửa" : "Chỉnh sửa hồ sơ"}
          </button>
        </div>
      </div>
    </div>
  );
}
