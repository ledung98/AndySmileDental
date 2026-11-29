// Modal tạo mới hoặc chỉnh sửa khoa
import { useState } from "react";
import { toast } from "sonner";
import { createDepartment, updateDepartment } from "../../../../api/departmentApi";
import { getErrorMessage } from "../../../../utils/errorUtils";
import type { DepartmentResponse } from "../../../../types/department";
import DialogA11y from "../../../../components/shared/DialogA11y";

interface DepartmentModalProps {
  editing: DepartmentResponse | null;
  onClose: () => void;
  onSaved: () => void;
}

export default function DepartmentModal({
  editing,
  onClose,
  onSaved,
}: DepartmentModalProps) {
  const [name, setName] = useState(editing?.departmentName ?? "");
  const [desc, setDesc] = useState(editing?.description ?? "");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!name.trim()) {
      toast.error("Vui lòng nhập tên khoa");
      return;
    }
    setSubmitting(true);
    try {
      if (editing) {
        await updateDepartment(editing.departmentId, {
          departmentName: name.trim(),
          description: desc.trim(),
        });
        toast.success("Cập nhật khoa thành công");
      } else {
        await createDepartment({
          departmentName: name.trim(),
          description: desc.trim(),
        });
        toast.success("Tạo khoa thành công");
      }
      onSaved();
      onClose();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs animate-fadeIn">
      <DialogA11y onClose={onClose} />
      <div className="bg-white rounded-2xl border border-neutral-200 w-full max-w-md p-6 shadow-xl">
        <h2 className="text-lg font-semibold text-neutral-800 mb-5">
          {editing ? "Chỉnh sửa khoa" : "Thêm khoa mới"}
        </h2>
        <div className="space-y-4">
          <div>
            <label className="form-label mb-1.5 block">
              Tên khoa <span className="text-red-500">*</span>
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ví dụ: Khoa Niềng Răng"
              className="form-input"
            />
          </div>
          <div>
            <label className="form-label mb-1.5 block">Mô tả</label>
            <textarea
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              rows={3}
              placeholder="Mô tả ngắn về khoa..."
              className="form-input resize-none"
            />
          </div>
        </div>
        <div className="flex gap-3 mt-6 justify-end">
          <button onClick={onClose} disabled={submitting} className="btn btn-secondary">
            Huỷ
          </button>
          <button onClick={handleSubmit} disabled={submitting} className="btn btn-primary">
            {submitting ? "Đang lưu..." : editing ? "Cập nhật" : "Tạo mới"}
          </button>
        </div>
      </div>
    </div>
  );
}
