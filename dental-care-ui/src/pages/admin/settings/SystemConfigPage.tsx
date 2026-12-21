// Trang cấu hình hệ thống — Admin chỉnh sửa các tham số vận hành phòng khám
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { getAllConfigs, updateConfig } from "../../../api/systemConfigApi";
import type {
  SystemConfigResponse,
  UpdateSystemConfigRequest,
} from "../../../types/systemConfig";
import PageHeader from "../../../components/ui/PageHeader";
import { getErrorMessage } from "../../../utils/errorUtils";
import { formatDateTime } from "../../../utils/formatUtils";
import DialogA11y from "../../../components/shared/DialogA11y";

// Label tiếng Việt cho từng config key
const CONFIG_LABELS: Record<string, { label: string; hint: string }> = {
  min_slots_per_day: {
    label: "Số slot tối thiểu mỗi ngày",
    hint: "Số slot bác sĩ phải đăng ký tối thiểu trong 1 ngày làm việc",
  },
  slot_lock_minutes: {
    label: "Thời gian giữ slot (phút)",
    hint: "Số phút hệ thống giữ slot khi bệnh nhân đang đặt lịch",
  },
  noshow_threshold_minutes: {
    label: "Ngưỡng NO_SHOW (phút)",
    hint: "Số phút quá giờ hẹn trước khi hệ thống có thể xử lý NO_SHOW",
  },
  otp_expiry_minutes: {
    label: "Thời hạn OTP (phút)",
    hint: "Số phút OTP còn hiệu lực sau khi gửi",
  },
  otp_max_attempts: {
    label: "Số lần nhập OTP sai tối đa",
    hint: "Quá số lần này thì khoá phiên đăng ký",
  },
  otp_max_resend_per_hour: {
    label: "Số lần gửi lại OTP / giờ",
    hint: "Giới hạn gửi lại OTP trong vòng 1 giờ",
  },
  max_login_attempts: {
    label: "Số lần đăng nhập sai tối đa",
    hint: "Quá số lần này thì khoá tài khoản, chỉ người quản trị mở khoá được",
  },
  clinic_name: {
    label: "Tên phòng khám",
    hint: "Tên phòng khám, hiện ở trang Giới thiệu",
  },
  clinic_phone: {
    label: "Số điện thoại",
    hint: "Hotline phòng khám, hiện ở trang Giới thiệu và đơn thuốc",
  },
  clinic_email: {
    label: "Email liên hệ",
    hint: "Email liên hệ hiện ở trang Giới thiệu",
  },
  clinic_address: {
    label: "Địa chỉ",
    hint: "Địa chỉ phòng khám, hiện ở trang Giới thiệu và đơn thuốc",
  },
  clinic_hours: {
    label: "Giờ làm việc",
    hint: "Các mục cách nhau bằng dấu chấm phẩy",
  },
  clinic_map_url: {
    label: "Liên kết Google Maps",
    hint: "Link Google Maps (https) của phòng khám",
  },
};

interface EditState {
  key: string;
  configValue: string;
  description: string;
}

export default function SystemConfigPage() {
  const [configs, setConfigs] = useState<SystemConfigResponse[]>([]);
  // Đặt mặc định là true để tránh phải gọi setLoading(true) đồng bộ trong useEffect
  const [loading, setLoading] = useState(true);
  const [editTarget, setEditTarget] = useState<EditState | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState("");

  // Lấy toàn bộ config khi mount
  const fetchConfigs = async () => {
    try {
      const res = await getAllConfigs();
      setConfigs(res.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể tải danh sách cấu hình"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Sửa lỗi ESLint bằng cách gọi hàm async độc lập
    let isMounted = true;

    const initFetch = async () => {
      try {
        const res = await getAllConfigs();
        if (isMounted) {
          setConfigs(res.data.data);
        }
      } catch (err) {
        if (isMounted) {
          toast.error(getErrorMessage(err, "Không thể tải danh sách cấu hình"));
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    initFetch();

    return () => {
      isMounted = false;
    };
  }, []);

  // Mở modal sửa — điền sẵn giá trị hiện tại
  const openEdit = (config: SystemConfigResponse) => {
    setEditTarget({
      key: config.configKey,
      configValue: config.configValue,
      description: config.description ?? "",
    });
  };

  // Đóng modal
  const closeEdit = () => {
    if (!submitting) setEditTarget(null);
  };

  // Gửi cập nhật config
  const handleSubmit = async () => {
    if (!editTarget) return;
    setSubmitting(true);
    try {
      const payload: UpdateSystemConfigRequest = {
        configValue: editTarget.configValue.trim(),
        description: editTarget.description.trim() || undefined,
      };
      await updateConfig(editTarget.key, payload);
      toast.success("Cập nhật cấu hình thành công");
      setEditTarget(null);
      // Gọi lại sau khi submit hành động thì hoàn toàn hợp lệ
      setLoading(true);
      await fetchConfigs();
    } catch (err) {
      toast.error(getErrorMessage(err, "Cập nhật thất bại"));
    } finally {
      setSubmitting(false);
    }
  };

  // Lọc theo search
  const filtered = configs.filter((c) => {
    // Cấu hình giao diện trang chủ đã có màn riêng, ẩn khỏi trang này
    if (c.configKey.startsWith("landing_theme")) return false;
    const label = CONFIG_LABELS[c.configKey]?.label ?? c.configKey;
    return (
      c.configKey.toLowerCase().includes(search.toLowerCase()) ||
      label.toLowerCase().includes(search.toLowerCase())
    );
  });

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        breadcrumb={[{ label: "Quản trị" }, { label: "Cấu hình" }]}
        title="Cấu hình hệ thống"
        subtitle="Tham số vận hành phòng khám, chỉ người quản trị mới chỉnh sửa"
      />

      {/* Search */}
      <div className="card p-4">
        <input
          type="text"
          placeholder="Tìm kiếm theo tên cấu hình..."
          className="form-input max-w-sm"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* Table */}
      <div className="card">
        {loading ? (
          // Skeleton loader
          <div className="p-4 space-y-3">
            {Array.from({ length: 7 }).map((_, i) => (
              <div
                key={i}
                className="h-12 rounded-xl bg-surface-subtle animate-pulse"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          // Empty state
          <div className="flex flex-col items-center justify-center py-20 text-muted">
            <svg
              className="w-16 h-16 mb-4 text-placeholder"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
              />
            </svg>
            <p className="text-sm">Không tìm thấy cấu hình nào</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Tên cấu hình</th>
                <th className="w-64">Giá trị hiện tại</th>
                <th>Mô tả</th>
                <th>Cập nhật lần cuối</th>
                <th>Hành động</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((config) => {
                const meta = CONFIG_LABELS[config.configKey];
                return (
                  <tr key={config.configKey}>
                    <td className="font-medium text-brand">
                      {meta?.label ?? config.configKey}
                    </td>
                    <td>
                      <span
                        className="badge badge-info max-w-full"
                        style={{ whiteSpace: "normal", wordBreak: "break-all" }}
                      >
                        {config.configValue}
                      </span>
                    </td>
                    <td className="text-muted text-sm max-w-xs">
                      {config.description ?? meta?.hint ?? "—"}
                    </td>
                    <td className="text-muted text-sm whitespace-nowrap">
                      {formatDateTime(config.updatedAt)}
                    </td>
                    <td>
                      <button
                        className="btn btn-sm btn-secondary"
                        onClick={() => openEdit(config)}
                      >
                        Chỉnh sửa
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        )}
      </div>

      {/* Modal chỉnh sửa */}
      {/* Portal ra body: khung trang có transform (animate-pageIn) làm position fixed bị gò vào vùng nội dung */}
      {editTarget && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/40 backdrop-blur-sm">
          <DialogA11y onClose={() => setEditTarget(null)} />
          <div className="card w-full max-w-md p-6 space-y-4 rounded-xl">
            <h2 className="text-lg font-medium text-brand">
              Chỉnh sửa cấu hình
            </h2>
            <p className="text-sm text-muted font-mono bg-surface-subtle px-3 py-1.5 rounded-xl">
              {editTarget.key}
            </p>

            <div className="space-y-1">
              <label className="form-label">Giá trị</label>
              <input
                type="text"
                className="form-input"
                value={editTarget.configValue}
                onChange={(e) =>
                  setEditTarget((prev) =>
                    prev ? { ...prev, configValue: e.target.value } : null,
                  )
                }
                disabled={submitting}
              />
              {CONFIG_LABELS[editTarget.key] && (
                <p className="text-xs text-muted mt-1">
                  {CONFIG_LABELS[editTarget.key].hint}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <label className="form-label">Mô tả (tuỳ chọn)</label>
              <input
                type="text"
                className="form-input"
                value={editTarget.description}
                onChange={(e) =>
                  setEditTarget((prev) =>
                    prev ? { ...prev, description: e.target.value } : null,
                  )
                }
                disabled={submitting}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                className="btn btn-secondary"
                onClick={closeEdit}
                disabled={submitting}
              >
                Huỷ
              </button>
              <button
                className="btn btn-primary"
                onClick={handleSubmit}
                disabled={submitting || !editTarget.configValue.trim()}
              >
                {submitting ? "Đang lưu..." : "Lưu thay đổi"}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
