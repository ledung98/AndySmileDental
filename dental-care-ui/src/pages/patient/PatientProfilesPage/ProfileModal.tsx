// Modal tạo/sửa hồ sơ bệnh nhân — tách từ PatientProfilesPage để giảm kích thước orchestrator
// Nhận toàn bộ state và handler từ usePatientProfiles qua props

import { useState } from "react";
import { X } from "lucide-react";
import type { PatientProfileResponse } from "../../../api/bookingPublicApi";
import {
  BLOOD_TYPES,
  RELATIONSHIP_LABELS,
  CLINIC_PHONE,
  type ProfileForm,
} from "./patientProfilesConstants";
import DialogA11y from "../../../components/shared/DialogA11y";
import ConfirmModal from "../../../components/shared/ConfirmModal";

interface ProfileModalProps {
  show: boolean;
  editingId: string | null;
  form: ProfileForm;
  submitting: boolean;
  profiles: PatientProfileResponse[];
  onClose: () => void;
  onFieldChange: (field: keyof ProfileForm, val: string | number) => void;
  onSubmit: () => void;
  onDelete: (id: string, isSelf: boolean) => void;
}

export default function ProfileModal({
  show,
  editingId,
  form,
  submitting,
  profiles,
  onClose,
  onFieldChange,
  onSubmit,
  onDelete,
}: ProfileModalProps) {
  // Hỏi lại trước khi xoá hồ sơ liên kết, nêu rõ tên hồ sơ
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  if (!show) return null;

  const activeProfiles = profiles.filter((p) => !p.deleted);
  const editingProfile = editingId
    ? profiles.find((p) => p.patientProfileId === editingId)
    : null;
  const isSelfProfile = editingProfile?.self ?? false;
  const isNewSelf = !editingId && activeProfiles.length === 0;

  // Tên nút submit thay đổi tuỳ ngữ cảnh
  const submitLabel = submitting
    ? "Đang lưu..."
    : editingId
      ? "Lưu thay đổi"
      : isNewSelf
        ? "Tạo hồ sơ cá nhân"
        : "Thêm hồ sơ liên kết";

  // Phần nhập SĐT / Email — ẩn khi tạo hồ sơ SELF mới, đọc-only khi sửa hồ sơ SELF
  const renderContactFields = () => {
    if (isNewSelf) return null;

    if (isSelfProfile) {
      return (
        <div className="rounded-xl p-4 space-y-3 bg-surface-subtle border border-line">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="form-label mb-1">Số điện thoại</div>
              <div className="text-sm font-medium text-ink">
                {editingProfile?.phoneNumber || (
                  <span className="text-muted">Chưa có</span>
                )}
              </div>
            </div>
            <div>
              <div className="form-label mb-1">Email</div>
              <div className="text-sm font-medium text-ink">
                {editingProfile?.email || (
                  <span className="text-muted">Chưa có</span>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-start gap-2 text-xs text-brand">
            <span className="shrink-0 mt-0.5">ℹ️</span>
            <span>
              Số điện thoại và email là thông tin tài khoản, không thể tự thay
              đổi. Để cập nhật, vui lòng liên hệ lễ tân tại quầy hoặc gọi{" "}
              <a
                href={`tel:${CLINIC_PHONE.replace(/\s/g, "")}`}
                className="font-medium underline text-brand"
              >
                {CLINIC_PHONE}
              </a>
              .
            </span>
          </div>
        </div>
      );
    }

    // Hồ sơ liên kết: nhập tự do
    return (
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="form-label">Số điện thoại</label>
          <input
            className="form-input"
            placeholder="0901234567"
            value={form.phoneNumber}
            onChange={(e) => onFieldChange("phoneNumber", e.target.value)}
          />
        </div>
        <div>
          <label className="form-label">Email</label>
          <input
            type="email"
            className="form-input"
            placeholder="example@email.com"
            value={form.email}
            onChange={(e) => onFieldChange("email", e.target.value)}
          />
        </div>
      </div>
    );
  };

  // Phần CCCD / Quan hệ — tạo hồ sơ liên kết thì có thêm dropdown quan hệ
  const renderIdAndRelation = () => {
    const isLinkedNew = !editingId && activeProfiles.length > 0;
    if (isLinkedNew) {
      return (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="form-label">CCCD/CMND</label>
            <input
              className="form-input"
              placeholder="012345678901"
              value={form.identityNumber}
              onChange={(e) => onFieldChange("identityNumber", e.target.value)}
            />
          </div>
          <div>
            <label className="form-label">Quan hệ với bạn</label>
            <select
              className="form-input"
              value={form.relationshipType}
              onChange={(e) =>
                onFieldChange("relationshipType", Number(e.target.value))
              }
            >
              {Object.entries(RELATIONSHIP_LABELS)
                .filter(([k]) => Number(k) !== 0)
                .map(([k, v]) => (
                  <option key={k} value={Number(k)}>
                    {v}
                  </option>
                ))}
            </select>
          </div>
        </div>
      );
    }
    return (
      <div>
        <label className="form-label">CCCD/CMND</label>
        <input
          className="form-input"
          placeholder="012345678901"
          value={form.identityNumber}
          onChange={(e) => onFieldChange("identityNumber", e.target.value)}
        />
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
      style={{ background: "rgba(0,0,0,0.45)", minHeight: "100dvh" }}
    >
      <DialogA11y onClose={onClose} />
      <div className="bg-surface-raised rounded-2xl w-full max-w-2xl max-h-[90dvh] overflow-y-auto shadow-xl">
        <div className="p-6 space-y-4">
          {/* Header modal */}
          <div className="flex items-center justify-between">
            <h2 className="text-base font-medium text-ink">
              {editingId
                ? "Chỉnh sửa hồ sơ"
                : isNewSelf
                  ? "Tạo hồ sơ cá nhân"
                  : "Thêm hồ sơ liên kết"}
            </h2>
            <button
              className="p-1 rounded-xl text-muted hover:text-muted hover:bg-surface-subtle bg-transparent border-0 cursor-pointer transition-colors"
              onClick={onClose}
            >
              <X size={18} />
            </button>
          </div>

          {/* Họ và tên */}
          <div>
            <label className="form-label">Họ và tên *</label>
            <input
              className="form-input"
              placeholder="Nguyễn Văn A"
              value={form.fullName}
              onChange={(e) => onFieldChange("fullName", e.target.value)}
            />
          </div>

          {/* Ngày sinh / Giới tính / Nhóm máu */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="form-label">Ngày sinh *</label>
              <input
                type="date"
                className="form-input"
                value={form.dateOfBirth}
                onChange={(e) => onFieldChange("dateOfBirth", e.target.value)}
              />
            </div>
            <div>
              <label className="form-label">Giới tính</label>
              <select
                className="form-input"
                value={form.gender}
                onChange={(e) => onFieldChange("gender", Number(e.target.value))}
              >
                <option value={0}>Nam</option>
                <option value={1}>Nữ</option>
                <option value={2}>Khác</option>
              </select>
            </div>
            <div>
              <label className="form-label">Nhóm máu</label>
              <select
                className="form-input"
                value={form.bloodType}
                onChange={(e) => onFieldChange("bloodType", e.target.value)}
              >
                <option value="">-- Chọn --</option>
                {BLOOD_TYPES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* SĐT / Email */}
          {renderContactFields()}

          {/* CCCD / Quan hệ */}
          {renderIdAndRelation()}

          {/* Địa chỉ */}
          <div>
            <label className="form-label">Địa chỉ</label>
            <input
              className="form-input"
              placeholder="Số nhà, đường, phường/xã..."
              value={form.streetAddress}
              onChange={(e) => onFieldChange("streetAddress", e.target.value)}
            />
          </div>

          {/* Dị ứng / Tiền sử bệnh */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="form-label">Dị ứng</label>
              <textarea
                className="form-input"
                rows={2}
                placeholder="Ghi chú về dị ứng thuốc, thức ăn..."
                value={form.allergyNote}
                onChange={(e) => onFieldChange("allergyNote", e.target.value)}
              />
            </div>
            <div>
              <label className="form-label">Tiền sử bệnh</label>
              <textarea
                className="form-input"
                rows={2}
                placeholder="Các bệnh lý đã có, đang điều trị..."
                value={form.medicalHistory}
                onChange={(e) =>
                  onFieldChange("medicalHistory", e.target.value)
                }
              />
            </div>
          </div>

          {/* Nút xoá — chỉ hiện khi đang sửa hồ sơ liên kết (không phải SELF) */}
          {editingId && editingProfile && !editingProfile.self && (
            <div className="pt-1">
              <button
                className="btn btn-danger w-full"
                disabled={submitting}
                onClick={() => setConfirmingDelete(true)}
              >
                Xoá hồ sơ này
              </button>
            </div>
          )}

          <ConfirmModal
            open={confirmingDelete && !!editingId}
            title="Xoá hồ sơ liên kết?"
            message={`Hồ sơ "${editingProfile?.fullName ?? ""}" sẽ bị xoá khỏi danh sách và không dùng để đặt lịch được nữa.`}
            confirmLabel="Xoá hồ sơ"
            confirmVariant="danger"
            onCancel={() => setConfirmingDelete(false)}
            onConfirm={() => {
              setConfirmingDelete(false);
              onClose();
              if (editingId) onDelete(editingId, false);
            }}
          />

          {/* Footer: Huỷ + Lưu */}
          <div className="flex gap-3 pt-1">
            <button
              className="btn btn-secondary flex-1"
              onClick={onClose}
              disabled={submitting}
            >
              Huỷ
            </button>
            <button
              className="btn btn-primary flex-1"
              onClick={onSubmit}
              disabled={submitting}
            >
              {submitLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
