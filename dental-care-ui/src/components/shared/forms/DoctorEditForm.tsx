// Form chỉnh sửa thông tin bác sĩ — dùng trong modal của DoctorProfileTab
// Nhận form state từ ngoài, không tự quản lý state, chỉ gọi onChange khi cần cập nhật
import type { UpdateStaffRequest, StaffResponse } from "../../../api/staffApi";
import type { DepartmentResponse } from "../../../types/department";

const DEGREE_OPTIONS = [
  { value: 0, label: "Bác sĩ" },
  { value: 1, label: "Chuyên khoa I" },
  { value: 2, label: "Chuyên khoa II" },
  { value: 3, label: "Thạc sĩ" },
  { value: 4, label: "Tiến sĩ" },
  { value: 5, label: "Giáo sư" },
];

const GENDER_OPTIONS = [
  { value: 0, label: "Nam" },
  { value: 1, label: "Nữ" },
  { value: 2, label: "Khác" },
];

interface Props {
  form: UpdateStaffRequest;
  onChange: (updated: UpdateStaffRequest) => void;
  doctor: StaffResponse;
  departments: DepartmentResponse[];
  uploadingAvatar: boolean;
  onAvatarChange: (e: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
}

export default function DoctorEditForm({
  form,
  onChange,
  doctor,
  departments,
  uploadingAvatar,
  onAvatarChange,
}: Props) {
  // Hàm tiện ích cập nhật một field trong form mà không ảnh hưởng các field còn lại
  const set = <K extends keyof UpdateStaffRequest>(key: K, value: UpdateStaffRequest[K]) =>
    onChange({ ...form, [key]: value });

  return (
    <div className="space-y-6">
      {/* Avatar */}
      <div className="flex items-center gap-4">
        <div className="relative shrink-0">
          <img
            src={doctor.avatarUrl ?? `https://ui-avatars.com/api/?name=${encodeURIComponent(doctor.fullName)}&background=0d9488&color=fff&size=80`}
            alt={doctor.fullName}
            className="w-20 h-20 rounded-2xl object-cover border border-neutral-200"
          />
          {uploadingAvatar && (
            <div className="absolute inset-0 rounded-2xl bg-black/40 flex items-center justify-center">
              <span className="text-white text-xs">Đang tải...</span>
            </div>
          )}
        </div>
        <div className="space-y-1">
          <p className="text-sm font-medium text-neutral-700">Ảnh đại diện</p>
          <p className="text-xs text-neutral-400">JPG, PNG, WebP, tối đa 2MB</p>
          <label className="btn btn-secondary text-xs py-1 px-3 cursor-pointer inline-block">
            {uploadingAvatar ? "Đang tải..." : "Chọn ảnh mới"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              disabled={uploadingAvatar}
              onChange={onAvatarChange}
            />
          </label>
        </div>
      </div>

      {/* Thông tin cá nhân */}
      <div>
        <h3 className="text-xs font-medium text-neutral-400 uppercase tracking-widest mb-3 pb-1 border-b border-neutral-100">
          Thông tin cá nhân
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="form-label mb-1 block">
              Họ và tên <span className="text-red-500">*</span>
            </label>
            <input
              value={form.fullName}
              onChange={(e) => set("fullName", e.target.value)}
              className="form-input"
              placeholder="Nguyễn Văn A"
            />
          </div>
          <div>
            <label className="form-label mb-1 block">
              Số điện thoại <span className="text-red-500">*</span>
            </label>
            <input
              value={form.phoneNumber}
              onChange={(e) => set("phoneNumber", e.target.value)}
              className="form-input"
              placeholder="09xxxxxxxx"
            />
          </div>
          <div>
            <label className="form-label mb-1 block">Email</label>
            <input
              value={form.email ?? ""}
              onChange={(e) => set("email", e.target.value)}
              className="form-input"
              placeholder="bacsi@email.com"
              type="email"
            />
          </div>
          <div>
            <label className="form-label mb-1 block">Giới tính</label>
            <select
              value={form.gender}
              onChange={(e) => set("gender", Number(e.target.value))}
              className="form-input"
            >
              {GENDER_OPTIONS.map((g) => (
                <option key={g.value} value={g.value}>{g.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="form-label mb-1 block">CCCD / CMND</label>
            <input
              value={form.identityNumber ?? ""}
              onChange={(e) => set("identityNumber", e.target.value)}
              className="form-input"
              placeholder="012345678910"
            />
          </div>
          <div>
            <label className="form-label mb-1 block">Ngày vào làm</label>
            <input
              type="date"
              value={form.hireDate ?? ""}
              onChange={(e) => set("hireDate", e.target.value)}
              className="form-input"
            />
          </div>
        </div>
      </div>

      {/* Thông tin chuyên môn */}
      <div>
        <h3 className="text-xs font-medium text-neutral-400 uppercase tracking-widest mb-3 pb-1 border-b border-neutral-100">
          Thông tin chuyên môn
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="form-label mb-1 block">Khoa phụ trách</label>
            <select
              value={form.departmentId ?? ""}
              onChange={(e) => set("departmentId", e.target.value ? Number(e.target.value) : undefined)}
              className="form-input"
            >
              <option value="">-- Chưa phân khoa --</option>
              {departments.map((d) => (
                <option key={d.departmentId} value={d.departmentId}>{d.departmentName}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="form-label mb-1 block">Học vị</label>
            <select
              value={form.degree ?? 0}
              onChange={(e) => set("degree", Number(e.target.value))}
              className="form-input"
            >
              {DEGREE_OPTIONS.map((d) => (
                <option key={d.value} value={d.value}>{d.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="form-label mb-1 block">Chuyên môn</label>
            <input
              value={form.specialization ?? ""}
              onChange={(e) => set("specialization", e.target.value)}
              className="form-input"
              placeholder="Ví dụ: Nha khoa thẩm mỹ, Implant"
            />
          </div>
          <div>
            <label className="form-label mb-1 block">Kinh nghiệm (năm)</label>
            <input
              type="number"
              min={0}
              max={60}
              value={form.experienceYears ?? ""}
              onChange={(e) => set("experienceYears", e.target.value === "" ? undefined : Number(e.target.value))}
              className="form-input"
              placeholder="0"
            />
          </div>
        </div>
      </div>

      {/* Giới thiệu */}
      <div>
        <label className="form-label mb-1 block">Giới thiệu / Bio</label>
        <textarea
          rows={4}
          value={form.bio ?? ""}
          onChange={(e) => set("bio", e.target.value)}
          className="form-input resize-none"
          placeholder="Mô tả ngắn về bác sĩ, thế mạnh chuyên môn..."
        />
      </div>
    </div>
  );
}
