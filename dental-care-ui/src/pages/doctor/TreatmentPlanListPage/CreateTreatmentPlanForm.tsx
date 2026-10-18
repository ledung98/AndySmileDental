// Form tạo kế hoạch điều trị mới — render khi route /doctor/treatment-plans/new?bookingId=xxx
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { createTreatmentPlan } from "../../../api/treatmentPlanApi";
import type { CreateTreatmentPlanRequest } from "../../../types/treatmentPlan";
import { formatCurrency } from "./treatmentPlanConstants";

interface Props {
  bookingId: string;
}

export function CreateTreatmentPlanForm({ bookingId }: Props) {
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    planType: 0,
    planTitle: "",
    description: "",
    notes: "",
    startDate: new Date().toISOString().slice(0, 10),
    endDate: "",
    totalAmount: 0,
    initialDeposit: 0,
    monthlyPayment: 0,
    durationMonths: 1,
    totalSessions: 1,
  });

  // Tiền cọc tối thiểu 5% tổng chi phí — chỉ tính hiển thị gợi ý, BE validate lại
  const minDeposit = Math.ceil(form.totalAmount * 0.05);

  const handleSubmit = async () => {
    if (!form.planTitle.trim()) {
      toast.warning("Vui lòng nhập tên kế hoạch điều trị.");
      return;
    }
    if (form.totalAmount <= 0) {
      toast.warning("Tổng chi phí phải lớn hơn 0.");
      return;
    }
    if (form.initialDeposit < minDeposit) {
      toast.warning(
        `Tiền cọc tối thiểu 5% tổng chi phí (tối thiểu ${formatCurrency(minDeposit)}).`,
      );
      return;
    }
    if (form.totalSessions < 1) {
      toast.warning("Số buổi điều trị phải ít nhất là 1.");
      return;
    }
    if (form.planType === 0) {
      if (!form.durationMonths || form.durationMonths < 1) {
        toast.warning("Niềng răng (Braces) phải có số tháng điều trị.");
        return;
      }
      if (!form.monthlyPayment || form.monthlyPayment <= 0) {
        toast.warning("Niềng răng (Braces) phải có phí hàng tháng.");
        return;
      }
    }

    const payload: CreateTreatmentPlanRequest = {
      bookingId,
      planType: form.planType as 0 | 1 | 2,
      planTitle: form.planTitle,
      description: form.description || undefined,
      notes: form.notes || undefined,
      startDate: form.startDate,
      endDate: form.endDate || undefined,
      totalAmount: form.totalAmount,
      initialDeposit: form.initialDeposit,
      monthlyPayment: form.planType === 0 ? form.monthlyPayment : undefined,
      durationMonths: form.planType === 0 ? form.durationMonths : undefined,
      totalSessions: form.totalSessions,
    };

    setSaving(true);
    try {
      const res = await createTreatmentPlan(payload);
      toast.success("Tạo kế hoạch điều trị thành công.");
      navigate(`/doctor/treatment-plans/${res.data.data.treatmentPlanId}`, { replace: true });
    } catch {
      toast.error("Tạo kế hoạch điều trị thất bại. Vui lòng kiểm tra lại thông tin.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto p-6 space-y-6">
      <div>
        <button className="btn btn-secondary" onClick={() => navigate(-1)}>
          Quay lại
        </button>
      </div>

      <div className="card space-y-4">
        <h2 className="text-base font-semibold text-neutral-800">Tạo kế hoạch điều trị</h2>

        <div>
          <label className="form-label">Loại kế hoạch</label>
          <select
            className="form-input"
            value={form.planType}
            onChange={(e) => setForm({ ...form, planType: Number(e.target.value) })}
          >
            <option value={0}>Niềng răng (Braces)</option>
            <option value={1}>Cấy ghép Implant</option>
            <option value={2}>Khác</option>
          </select>
        </div>

        <div>
          <label className="form-label">Tên kế hoạch</label>
          <input
            className="form-input"
            value={form.planTitle}
            onChange={(e) => setForm({ ...form, planTitle: e.target.value })}
            placeholder="Ví dụ: Niềng răng mắc cài kim loại"
          />
        </div>

        <div>
          <label className="form-label">Mô tả</label>
          <textarea
            className="form-input"
            rows={2}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </div>

        <div>
          <label className="form-label">Ghi chú tổng quan (tùy chọn)</label>
          <textarea
            className="form-input"
            rows={2}
            placeholder="Ví dụ: Phác đồ điều trị niềng 18 tháng, tái khám mỗi 4 tuần..."
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </div>

        <div>
          <label className="form-label">
            Tổng số buổi điều trị <span className="text-status-danger ml-0.5">*</span>
          </label>
          <input
            type="number"
            min={1}
            className="form-input"
            value={form.totalSessions}
            onChange={(e) => setForm({ ...form, totalSessions: Math.max(1, Number(e.target.value)) })}
          />
          <p className="text-xs text-neutral-500 mt-1">
            Hệ thống dùng số này để theo dõi tiến độ và xác định buổi cuối để hiển thị tùy chọn hẹn tái khám.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="form-label">Ngày bắt đầu</label>
            <input
              type="date"
              className="form-input"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
            />
          </div>
          <div>
            <label className="form-label">Ngày kết thúc (dự kiến)</label>
            <input
              type="date"
              className="form-input"
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="form-label">Tổng chi phí</label>
            <input
              type="number"
              className="form-input"
              value={form.totalAmount}
              onChange={(e) => setForm({ ...form, totalAmount: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className="form-label">
              Tiền cọc (tối thiểu {formatCurrency(minDeposit)})
            </label>
            <input
              type="number"
              className="form-input"
              value={form.initialDeposit}
              onChange={(e) => setForm({ ...form, initialDeposit: Number(e.target.value) })}
            />
          </div>
        </div>

        {form.planType === 0 && (
          <div className="grid grid-cols-2 gap-3 border-t border-neutral-100 pt-3">
            <div>
              <label className="form-label">Số tháng điều trị</label>
              <input
                type="number"
                min={1}
                className="form-input"
                value={form.durationMonths}
                onChange={(e) => setForm({ ...form, durationMonths: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="form-label">Phí hàng tháng</label>
              <input
                type="number"
                className="form-input"
                value={form.monthlyPayment}
                onChange={(e) => setForm({ ...form, monthlyPayment: Number(e.target.value) })}
              />
            </div>
            <p className="col-span-2 text-xs text-neutral-500">
              Hệ thống tự sinh lịch thanh toán theo số tháng, mỗi kỳ cách nhau 1 tháng kể từ ngày bắt đầu.
            </p>
          </div>
        )}

        {form.planType === 1 && (
          <p className="text-xs text-neutral-500 border-t border-neutral-100 pt-3">
            Sau khi tạo, bạn sẽ thêm từng giai đoạn (session) thủ công trong trang chi tiết kế hoạch.
          </p>
        )}

        <div className="pt-2">
          <button className="btn btn-primary" disabled={saving} onClick={handleSubmit}>
            {saving ? "Đang lưu..." : "Lưu kế hoạch điều trị"}
          </button>
        </div>
      </div>
    </div>
  );
}
