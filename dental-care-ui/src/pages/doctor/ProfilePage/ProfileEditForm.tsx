// Form chỉnh sửa hồ sơ bác sĩ: bio, chuyên môn, học vấn, bằng cấp, ảnh, định hướng tương lai
import { X } from "lucide-react";
import { toast } from "sonner";
import { uploadDoctorCertificateImage, deleteDoctorCertificateImage } from "../../../api/doctorApi";
import { getErrorMessage } from "../../../utils/errorUtils";
import type { StaffResponse, UpdateDoctorProfileRequest } from "../../../types/doctor";

interface ProfileEditFormProps {
  profile: StaffResponse;
  form: UpdateDoctorProfileRequest;
  saving: boolean;
  uploadingCert: boolean;
  deletingCertId: string | null;
  onFormChange: (updated: UpdateDoctorProfileRequest) => void;
  onProfileUpdate: (updated: StaffResponse) => void;
  onUploadingCertChange: (val: boolean) => void;
  onDeletingCertIdChange: (id: string | null) => void;
  onSave: () => void;
  onCancel: () => void;
}

export default function ProfileEditForm({
  profile, form, saving, uploadingCert, deletingCertId,
  onFormChange, onProfileUpdate, onUploadingCertChange, onDeletingCertIdChange,
  onSave, onCancel,
}: ProfileEditFormProps) {
  return (
    <div className="card space-y-4">
      <div className="text-sm font-medium text-neutral-800">
        Cập nhật hồ sơ hiển thị
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="form-label">Chuyên môn</label>
          <input className="form-input" value={form.specialization ?? ""}
            onChange={(e) => onFormChange({ ...form, specialization: e.target.value })}
            placeholder="Cấy ghép Implant, Chỉnh nha..." />
        </div>
        <div>
          <label className="form-label">Năm kinh nghiệm</label>
          <input type="number" min={0} max={60} className="form-input"
            value={form.experienceYears ?? 0}
            onChange={(e) => onFormChange({ ...form, experienceYears: Number(e.target.value) })} />
        </div>

        <div className="col-span-2">
          <label className="form-label">Giới thiệu (Bio)</label>
          <textarea className="form-input" rows={4} value={form.bio ?? ""}
            onChange={(e) => onFormChange({ ...form, bio: e.target.value })}
            placeholder="Mô tả kinh nghiệm, phong cách khám chữa..." />
        </div>

        <div className="col-span-2">
          <label className="form-label">Học vấn &amp; Kinh nghiệm công tác</label>
          <textarea className="form-input" rows={5} value={form.education ?? ""}
            onChange={(e) => onFormChange({ ...form, education: e.target.value })}
            placeholder={`Ví dụ:\n- Đại học Y Dược TP.HCM (2010–2016)\n- Chứng chỉ Implant nâng cao — Thái Lan (2020)`} />
        </div>

        <div className="col-span-2">
          <label className="form-label">Bằng cấp &amp; Chứng chỉ</label>
          <textarea className="form-input mb-3" rows={3} value={form.certifications ?? ""}
            onChange={(e) => onFormChange({ ...form, certifications: e.target.value })}
            placeholder={`Ví dụ:\n- Bằng tốt nghiệp Bác sĩ Răng Hàm Mặt\n- Chứng chỉ Chỉnh nha (Orthodontics) — Hà Nội 2019`} />

          {/* Gallery ảnh bằng cấp */}
          {(profile.certificateImages ?? []).length > 0 && (
            <div className="flex flex-wrap gap-2 mb-3">
              {(profile.certificateImages ?? []).map((cert, idx) => (
                <div key={cert.id} className="relative group">
                  <img src={cert.imageUrl} alt={cert.caption ?? `Bằng cấp ${idx + 1}`}
                    className="w-24 h-24 object-cover rounded-xl border border-neutral-200" />
                  {/* Nút xóa dùng icon X từ lucide, bo tròn full, cỡ chuẩn */}
                  <button
                    disabled={deletingCertId === cert.id}
                    onClick={async () => {
                      onDeletingCertIdChange(cert.id);
                      try {
                        const res = await deleteDoctorCertificateImage(cert.id);
                        onProfileUpdate(res.data.data);
                        toast.success("Đã xoá ảnh bằng cấp.");
                      } catch (err) {
                        toast.error(getErrorMessage(err, "Xoá ảnh thất bại."));
                      } finally {
                        onDeletingCertIdChange(null);
                      }
                    }}
                    className="btn btn-danger absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full p-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    title="Xoá ảnh này"
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Nút upload ảnh bằng cấp mới */}
          <label className={`btn btn-secondary text-sm cursor-pointer inline-flex items-center gap-2 ${uploadingCert ? "opacity-60 pointer-events-none" : ""}`}>
            {uploadingCert ? "Đang tải lên..." : "+ Thêm ảnh bằng cấp"}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
              disabled={uploadingCert}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                if (file.size > 5 * 1024 * 1024) { toast.warning("Ảnh tối đa 5MB."); return; }
                onUploadingCertChange(true);
                try {
                  const res = await uploadDoctorCertificateImage(file);
                  onProfileUpdate(res.data.data);
                  toast.success("Thêm ảnh bằng cấp thành công.");
                } catch (err) {
                  toast.error(getErrorMessage(err, "Không thể tải ảnh lên."));
                } finally {
                  onUploadingCertChange(false);
                  e.target.value = "";
                }
              }} />
          </label>
          <p className="text-xs text-neutral-400 mt-1.5">
            Ảnh bằng cấp được lưu ngay khi tải lên, không cần nhấn "Lưu thay đổi". Định dạng JPG/PNG/WebP, tối đa 5 MB.
          </p>
        </div>

        <div className="col-span-2">
          <label className="form-label">Định hướng tương lai</label>
          <textarea className="form-input" rows={3} value={form.futureDirection ?? ""}
            onChange={(e) => onFormChange({ ...form, futureDirection: e.target.value })}
            placeholder="Ví dụ: Tiếp tục nghiên cứu chuyên sâu về Implant toàn hàm..." />
        </div>
      </div>

      <div className="flex gap-2">
        <button className="btn btn-primary" disabled={saving} onClick={onSave}>
          {saving ? "Đang lưu..." : "Lưu thay đổi"}
        </button>
        <button className="btn btn-secondary" disabled={saving} onClick={onCancel}>Huỷ</button>
      </div>
    </div>
  );
}
