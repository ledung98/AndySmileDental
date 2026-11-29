// Modal tạo mới hoặc chỉnh sửa dịch vụ nha khoa
import { useState } from "react";
import { toast } from "sonner";
import {
  createDentalService,
  updateDentalService,
} from "../../../../api/dentalServiceApi";
import { SERVICE_TYPE_LABELS } from "../../../../types/dentalService";
import { getErrorMessage } from "../../../../utils/errorUtils";
import type { DentalServiceResponse } from "../../../../types/dentalService";
import type { DepartmentResponse } from "../../../../types/department";
import DialogA11y from "../../../../components/shared/DialogA11y";

interface DentalServiceModalProps {
  editing: DentalServiceResponse | null;
  departments: DepartmentResponse[];
  onClose: () => void;
  onSaved: () => void;
}

export default function DentalServiceModal({
  editing,
  departments,
  onClose,
  onSaved,
}: DentalServiceModalProps) {
  const [departmentId, setDepartmentId] = useState<number | "">(
    editing?.departmentId ?? ""
  );
  const [serviceName, setServiceName] = useState(editing?.serviceName ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [serviceType, setServiceType] = useState<number>(editing?.serviceType ?? 0);
  const [price, setPrice] = useState<string>(
    editing?.price ? String(editing.price) : ""
  );
  const [durationMinutes, setDurationMinutes] = useState<string>(
    editing?.durationMinutes ? String(editing.durationMinutes) : ""
  );
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!departmentId) { toast.error("Vui lòng chọn khoa"); return; }
    if (!serviceName.trim()) { toast.error("Vui lòng nhập tên dịch vụ"); return; }
    const priceNum = Number(price);
    const durationNum = Number(durationMinutes);
    if (isNaN(priceNum) || priceNum < 0) { toast.error("Giá phải là số không âm"); return; }
    if (isNaN(durationNum) || durationNum <= 0) { toast.error("Thời gian phải lớn hơn 0"); return; }

    setSubmitting(true);
    try {
      const payload = {
        departmentId: Number(departmentId),
        serviceName: serviceName.trim(),
        description: description.trim(),
        serviceType: serviceType as 0 | 1 | 2 | 3,
        price: priceNum,
        durationMinutes: durationNum,
      };
      if (editing) {
        await updateDentalService(editing.serviceId, payload);
        toast.success("Cập nhật dịch vụ thành công");
      } else {
        await createDentalService(payload);
        toast.success("Tạo dịch vụ thành công");
      }
      onSaved();
      onClose();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Có lỗi xảy ra"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 animate-fadeIn">
      <DialogA11y onClose={onClose} />
      <div className="bg-white rounded-2xl border border-neutral-200 w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
        <h2 className="text-lg font-medium text-neutral-800 mb-5">
          {editing ? "Chỉnh sửa dịch vụ" : "Thêm dịch vụ mới"}
        </h2>
        <div className="space-y-4">
          <div>
            <label className="form-label mb-1 block">
              Khoa <span className="text-red-500">*</span>
            </label>
            <select
              value={departmentId}
              onChange={(e) => setDepartmentId(Number(e.target.value))}
              className="form-input"
            >
              <option value="">-- Chọn khoa --</option>
              {departments.map((d) => (
                <option key={d.departmentId} value={d.departmentId}>
                  {d.departmentName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="form-label mb-1 block">
              Tên dịch vụ <span className="text-red-500">*</span>
            </label>
            <input
              value={serviceName}
              onChange={(e) => setServiceName(e.target.value)}
              placeholder="Ví dụ: Nhổ răng khôn"
              className="form-input"
            />
          </div>
          <div>
            <label className="form-label mb-1 block">
              Loại dịch vụ <span className="text-red-500">*</span>
            </label>
            <select
              value={serviceType}
              onChange={(e) => setServiceType(Number(e.target.value))}
              className="form-input"
            >
              {Object.entries(SERVICE_TYPE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="form-label mb-1 block">
                Giá (VND) <span className="text-red-500">*</span>
              </label>
              <input
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                type="number"
                min="0"
                placeholder="0"
                className="form-input"
              />
            </div>
            <div>
              <label className="form-label mb-1 block">
                Thời gian (phút) <span className="text-red-500">*</span>
              </label>
              <input
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                type="number"
                min="1"
                placeholder="30"
                className="form-input"
              />
            </div>
          </div>
          <div>
            <label className="form-label mb-1 block">Mô tả</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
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
