// Modal thêm mới nhân viên — dùng chung cho bác sĩ và lễ tân/thu ngân
// isDoctor=true → hiện thêm fields chuyên môn, học vị, khoa
import type { CreateStaffRequest } from "../../../../api/staffApi";
import type { DepartmentResponse } from "../../../../types/department";
import DialogA11y from "../../../../components/shared/DialogA11y";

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
  isDoctor: boolean;
  form: CreateStaffRequest;
  departments: DepartmentResponse[];
  submitting: boolean;
  onChange: (updated: CreateStaffRequest) => void;
  onSubmit: () => void;
  onClose: () => void;
}

function FormField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label className="form-label text-xs font-medium block">{label}</label>
      {children}
    </div>
  );
}

export default function StaffCreateModal({
  isDoctor,
  form,
  departments,
  submitting,
  onChange,
  onSubmit,
  onClose,
}: Props) {
  const set = <K extends keyof CreateStaffRequest>(key: K, value: CreateStaffRequest[K]) =>
    onChange({ ...form, [key]: value });

  const tabLabel = isDoctor ? "bác sĩ" : "lễ tân";

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 backdrop-blur-xs">
      <DialogA11y onClose={onClose} />
      <div className="card w-full max-w-lg shadow-xl flex flex-col max-h-[85vh] p-0 overflow-hidden">
        <div className="p-4 border-b border-neutral-100 dark:border-neutral-50">
          <h2 className="text-base font-semibold text-neutral-800 dark:text-neutral-800">
            Thêm {tabLabel} mới
          </h2>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto flex-1 text-sm">
          <FormField label="Họ tên *">
            <input className="form-input w-full" placeholder="Nguyễn Văn A"
              value={form.fullName} onChange={(e) => set("fullName", e.target.value)} />
          </FormField>

          <FormField label="Số điện thoại *">
            <input className="form-input w-full" placeholder="09xxxxxxxx"
              value={form.phoneNumber} onChange={(e) => set("phoneNumber", e.target.value)} />
            <p className="text-xs text-neutral-400 mt-1">
              Mật khẩu mặc định:{" "}
              <strong className="text-neutral-600 dark:text-neutral-600">
                {isDoctor ? "Doctor@123" : "Receptionist@123"}
              </strong>. Nhân viên tự đổi khi đăng nhập lần đầu.
            </p>
          </FormField>

          <FormField label="Email">
            <input className="form-input w-full" placeholder="email@andysmile.vn"
              value={form.email ?? ""} onChange={(e) => set("email", e.target.value)} />
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Giới tính">
              <select className="form-input w-full" value={form.gender}
                onChange={(e) => set("gender", Number(e.target.value))}>
                {GENDER_OPTIONS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
              </select>
            </FormField>
            {isDoctor ? (
              <FormField label="Học vị">
                <select className="form-input w-full" value={form.degree ?? 0}
                  onChange={(e) => set("degree", Number(e.target.value))}>
                  {DEGREE_OPTIONS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
                </select>
              </FormField>
            ) : (
              <FormField label="Ngày vào làm">
                <input type="date" className="form-input w-full"
                  value={form.hireDate ?? ""} onChange={(e) => set("hireDate", e.target.value)} />
              </FormField>
            )}
          </div>

          {isDoctor && (
            <>
              {departments.length > 0 && (
                <FormField label="Khoa ban">
                  <select className="form-input w-full" value={form.departmentId ?? ""}
                    onChange={(e) => set("departmentId", e.target.value ? Number(e.target.value) : undefined)}>
                    <option value="">-- Chọn khoa --</option>
                    {departments.map((d) => <option key={d.departmentId} value={d.departmentId}>{d.departmentName}</option>)}
                  </select>
                </FormField>
              )}
              <FormField label="Chuyên môn">
                <input className="form-input w-full" placeholder="Răng tổng quát, Chỉnh nha..."
                  value={form.specialization ?? ""} onChange={(e) => set("specialization", e.target.value)} />
              </FormField>
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Kinh nghiệm (năm)">
                  <input type="number" className="form-input w-full" value={form.experienceYears ?? 0}
                    onChange={(e) => set("experienceYears", Number(e.target.value))} />
                </FormField>
                <FormField label="Ngày vào làm">
                  <input type="date" className="form-input w-full"
                    value={form.hireDate ?? ""} onChange={(e) => set("hireDate", e.target.value)} />
                </FormField>
              </div>
            </>
          )}
        </div>

        <div className="p-4 border-t border-neutral-100 dark:border-neutral-50 flex justify-end gap-2 bg-neutral-50 dark:bg-neutral-50/50 rounded-b-xl">
          <button onClick={onClose} className="btn btn-secondary" disabled={submitting}>Huỷ</button>
          <button onClick={onSubmit} disabled={submitting} className="btn btn-primary disabled:opacity-50">
            {submitting ? "Đang tạo..." : `Tạo ${tabLabel}`}
          </button>
        </div>
      </div>
    </div>
  );
}
