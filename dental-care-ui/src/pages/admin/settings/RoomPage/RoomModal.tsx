// Modal tạo mới hoặc chỉnh sửa phòng khám
import { useState } from "react";
import { toast } from "sonner";
import { createRoom, updateRoom } from "../../../../api/roomApi";
import { getErrorMessage } from "../../../../utils/errorUtils";
import type { RoomResponse } from "../../../../types/room";
import type { DepartmentResponse } from "../../../../types/department";
import DialogA11y from "../../../../components/shared/DialogA11y";

interface RoomModalProps {
  editing: RoomResponse | null;
  departments: DepartmentResponse[];
  onClose: () => void;
  onSaved: () => void;
}

export default function RoomModal({
  editing,
  departments,
  onClose,
  onSaved,
}: RoomModalProps) {
  const [departmentId, setDepartmentId] = useState<number | "">(
    editing?.departmentId ?? ""
  );
  const [roomName, setRoomName] = useState(editing?.roomName ?? "");
  const [desc, setDesc] = useState(editing?.description ?? "");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!departmentId) { toast.error("Vui lòng chọn khoa"); return; }
    if (!roomName.trim()) { toast.error("Vui lòng nhập tên phòng"); return; }

    setSubmitting(true);
    try {
      const payload = {
        departmentId: Number(departmentId),
        roomName: roomName.trim(),
        description: desc.trim(),
      };
      if (editing) {
        await updateRoom(editing.roomId, payload);
        toast.success("Cập nhật phòng thành công");
      } else {
        await createRoom(payload);
        toast.success("Tạo phòng thành công");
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <DialogA11y onClose={onClose} />
      <div className="w-full max-w-md bg-white rounded-2xl border border-neutral-200 p-6">
        <h2 className="text-lg font-medium text-neutral-800 mb-5">
          {editing ? "Chỉnh sửa phòng" : "Thêm phòng mới"}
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
              Tên phòng <span className="text-red-500">*</span>
            </label>
            <input
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              placeholder="Ví dụ: Phòng 101"
              className="form-input"
            />
          </div>
          <div>
            <label className="form-label mb-1 block">Mô tả</label>
            <textarea
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              rows={3}
              className="form-input resize-none"
            />
          </div>
        </div>
        <div className="flex items-center justify-end gap-3 mt-6">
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
