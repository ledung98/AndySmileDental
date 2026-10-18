// Khối quản lý các giai đoạn điều trị Implant — bác sĩ tự thêm thủ công từng giai đoạn
import { useState } from "react";
import { toast } from "sonner";
import { addTreatmentSession, updateTreatmentSessionStatus } from "../../../api/treatmentPlanApi";
import type { TreatmentPlanResponse } from "../../../types/treatmentPlan";
import { SESSION_STATUS_BADGE, SESSION_STATUS_LABEL, formatCurrency } from "./treatmentPlanConstants";

interface Props {
  planId: string;
  sessions: TreatmentPlanResponse["sessions"];
  isActive: boolean;
  onChanged: () => Promise<void>;
}

export function ImplantSessionsSection({ planId, sessions, isActive, onChanged }: Props) {
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    sessionLabel: "",
    sessionFee: 0,
    plannedDate: "",
    notes: "",
  });

  const handleAddSession = async () => {
    if (!form.sessionLabel.trim()) {
      toast.warning("Vui lòng nhập tên giai đoạn.");
      return;
    }
    if (form.sessionFee <= 0) {
      toast.warning("Phí giai đoạn phải lớn hơn 0.");
      return;
    }
    setSaving(true);
    try {
      await addTreatmentSession(planId, {
        sessionLabel: form.sessionLabel,
        sessionFee: form.sessionFee,
        plannedDate: form.plannedDate || undefined,
        notes: form.notes || undefined,
      });
      toast.success("Thêm giai đoạn điều trị thành công.");
      setForm({ sessionLabel: "", sessionFee: 0, plannedDate: "", notes: "" });
      setShowForm(false);
      await onChanged();
    } catch {
      toast.error("Thêm giai đoạn điều trị thất bại.");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateStatus = async (sessionId: string, status: 1 | 2) => {
    try {
      await updateTreatmentSessionStatus(planId, sessionId, { status });
      toast.success(status === 1 ? "Đã đánh dấu hoàn thành." : "Đã đánh dấu bỏ qua.");
      await onChanged();
    } catch {
      toast.error("Cập nhật trạng thái giai đoạn thất bại.");
    }
  };

  return (
    <div className="card space-y-4">
      <h3 className="text-sm font-semibold text-neutral-800">Các giai đoạn điều trị</h3>

      <table className="data-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Giai đoạn</th>
            <th>Ngày dự kiến</th>
            <th>Phí</th>
            <th>Trạng thái</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {sessions.map((s) => (
            <tr key={s.treatmentSessionId}>
              <td>{s.sessionOrder}</td>
              <td>{s.sessionLabel}</td>
              <td>{s.plannedDate || "—"}</td>
              <td>{formatCurrency(s.sessionFee)}</td>
              <td>
                <span className={`badge ${SESSION_STATUS_BADGE[s.status]}`}>
                  {SESSION_STATUS_LABEL[s.status]}
                </span>
              </td>
              <td>
                {isActive && s.status === 0 && (
                  <div className="flex gap-2">
                    <button
                      className="btn btn-secondary"
                      onClick={() => handleUpdateStatus(s.treatmentSessionId, 1)}
                    >
                      Hoàn thành
                    </button>
                    <button
                      className="btn btn-secondary"
                      onClick={() => handleUpdateStatus(s.treatmentSessionId, 2)}
                    >
                      Bỏ qua
                    </button>
                  </div>
                )}
              </td>
            </tr>
          ))}
          {sessions.length === 0 && (
            <tr>
              <td colSpan={6} className="text-center text-neutral-400">Chưa có giai đoạn nào</td>
            </tr>
          )}
        </tbody>
      </table>

      <p className="text-xs text-neutral-500">
        Việc thu tiền từng giai đoạn do Thu ngân (Admin) thực hiện tại trang Thu ngân, không thực hiện ở đây.
      </p>

      {isActive && (
        <>
          {!showForm ? (
            <button className="btn btn-secondary" onClick={() => setShowForm(true)}>
              + Thêm giai đoạn mới
            </button>
          ) : (
            <div className="space-y-3 border-t border-neutral-100 pt-3">
              <div>
                <label className="form-label">Tên giai đoạn</label>
                <input
                  className="form-input"
                  value={form.sessionLabel}
                  onChange={(e) => setForm({ ...form, sessionLabel: e.target.value })}
                  placeholder="Ví dụ: Đặt Implant"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="form-label">Phí giai đoạn</label>
                  <input
                    type="number"
                    className="form-input"
                    value={form.sessionFee}
                    onChange={(e) => setForm({ ...form, sessionFee: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="form-label">Ngày dự kiến</label>
                  <input
                    type="date"
                    className="form-input"
                    value={form.plannedDate}
                    onChange={(e) => setForm({ ...form, plannedDate: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className="form-label">Ghi chú</label>
                <textarea
                  className="form-input"
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </div>
              <div className="flex gap-2">
                <button className="btn btn-primary" disabled={saving} onClick={handleAddSession}>
                  {saving ? "Đang lưu..." : "Lưu giai đoạn"}
                </button>
                <button className="btn btn-secondary" onClick={() => setShowForm(false)}>Huỷ</button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
