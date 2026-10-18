// Form chỉnh sửa thông tin lễ tân/thu ngân — dùng ở ReceptionistEditModal và AdminReceptionistDetailPage
// Không dùng chung với DoctorEditForm vì fields khác nhau hoàn toàn
import type { UpdateStaffRequest, StaffResponse } from "../../../api/staffApi";

const GENDER_OPTIONS = [
  { value: 0, label: "Nam" },
  { value: 1, label: "Nữ" },
  { value: 2, label: "Khác" },
];

interface Props {
  form: UpdateStaffRequest;
  onChange: (updated: UpdateStaffRequest) => void;
  staff: StaffResponse;
  uploadingAvatar: boolean;
  onAvatarChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export default function ReceptionistEditForm({
  form,
  onChange,
  staff,
  uploadingAvatar,
  onAvatarChange,
}: Props) {
  const set = <K extends keyof UpdateStaffRequest>(
    key: K,
    value: UpdateStaffRequest[K]
  ) => onChange({ ...form, [key]: value });

  return (
    <div className="space-y-3 text-sm">
      <FormField label="Họ tên *">
        <input
          className="form-input w-full"
          value={form.fullName}
          onChange={(e) => set("fullName", e.target.value)}
        />
      </FormField>

      <FormField label="Số điện thoại *">
        <input
          className="form-input w-full"
          value={form.phoneNumber}
          onChange={(e) => set("phoneNumber", e.target.value)}
        />
      </FormField>

      <FormField label="Email">
        <input
          className="form-input w-full"
          value={form.email ?? ""}
          onChange={(e) => set("email", e.target.value)}
        />
      </FormField>

      <div className="grid grid-cols-2 gap-3">
        <FormField label="Giới tính">
          <select
            className="form-input w-full"
            value={form.gender}
            onChange={(e) => set("gender", Number(e.target.value))}
          >
            {GENDER_OPTIONS.map((g) => (
              <option key={g.value} value={g.value}>
                {g.label}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="Ngày vào làm">
          <input
            type="date"
            className="form-input w-full"
            value={form.hireDate ?? ""}
            onChange={(e) => set("hireDate", e.target.value)}
          />
        </FormField>
      </div>

      <FormField label="Ảnh đại diện">
        <div className="flex items-center gap-3">
          {staff.avatarUrl ? (
            <img
              src={staff.avatarUrl}
              alt="Avatar"
              className="w-14 h-14 rounded-full object-cover shrink-0 border border-neutral-200"
            />
          ) : (
            <div className="w-14 h-14 rounded-full bg-teal-100 dark:bg-teal-950 flex items-center justify-center text-teal-700 dark:text-teal-400 text-sm font-medium shrink-0">
              {staff.fullName.charAt(0)}
            </div>
          )}
          <label
            className={`btn btn-secondary text-xs cursor-pointer ${
              uploadingAvatar ? "opacity-60 pointer-events-none" : ""
            }`}
          >
            {uploadingAvatar ? "Đang tải lên..." : "Chọn ảnh từ máy"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              disabled={uploadingAvatar}
              onChange={onAvatarChange}
            />
          </label>
        </div>
        <p className="text-[11px] text-neutral-400 mt-1.5">
          Định dạng jpg/png/webp, tối đa 5MB.
        </p>
      </FormField>
    </div>
  );
}

function FormField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label className="form-label text-xs font-medium block">{label}</label>
      {children}
    </div>
  );
}
