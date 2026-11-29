// Modal chỉnh sửa thông tin lễ tân/thu ngân — bọc ReceptionistEditForm với header/footer chuẩn
import ReceptionistEditForm from "../../../../components/shared/forms/ReceptionistEditForm";
import type { UpdateStaffRequest, StaffResponse } from "../../../../api/staffApi";
import DialogA11y from "../../../../components/shared/DialogA11y";

interface Props {
  staff: StaffResponse;
  form: UpdateStaffRequest;
  uploadingAvatar: boolean;
  submitting: boolean;
  onChange: (updated: UpdateStaffRequest) => void;
  onAvatarChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSubmit: () => void;
  onClose: () => void;
}

export default function ReceptionistEditModal({
  staff, form, uploadingAvatar, submitting,
  onChange, onAvatarChange, onSubmit, onClose,
}: Props) {
  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 backdrop-blur-xs">
      <DialogA11y onClose={onClose} />
      <div className="card w-full max-w-lg shadow-xl flex flex-col max-h-[85vh] p-0 overflow-hidden">
        <div className="p-4 border-b border-neutral-100 shrink-0">
          <h2 className="text-base font-semibold text-neutral-800 dark:text-neutral-800">
            Chỉnh sửa thông tin — {staff.fullName}
          </h2>
        </div>
        <div className="p-4 overflow-y-auto flex-1">
          <ReceptionistEditForm
            form={form}
            onChange={onChange}
            staff={staff}
            uploadingAvatar={uploadingAvatar}
            onAvatarChange={onAvatarChange}
          />
        </div>
        <div className="p-4 border-t border-neutral-100 flex justify-end gap-2 bg-neutral-50 dark:bg-neutral-50/50 rounded-b-xl shrink-0">
          <button onClick={onClose} className="btn btn-secondary" disabled={submitting}>Huỷ</button>
          <button onClick={onSubmit} disabled={submitting} className="btn btn-primary disabled:opacity-50">
            {submitting ? "Đang lưu..." : "Lưu thay đổi"}
          </button>
        </div>
      </div>
    </div>
  );
}
