import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import PageHeader from "../../components/ui/PageHeader";
import {
  getMyNotifications,
  markAsRead,
  markAllAsRead,
  type NotificationItem,
} from "../../api/notificationApi";

// Chuyển ordinal loại thông báo thành nhãn tiếng Việt
function getNotificationTypeLabel(type: number): string {
  switch (type) {
    case 0: return "Lịch hẹn";
    case 1: return "Lịch khám";
    case 2: return "Thanh toán";
    case 3: return "Đánh giá";
    case 4: return "Hệ thống";
    default: return "Thông báo";
  }
}

// Trả về class badge chuẩn theo loại thông báo
function getNotificationTypeColor(type: number): string {
  switch (type) {
    case 2:
      return "badge-warning";
    case 4:
      return "badge-neutral";
    default:
      return "badge-info";
  }
}

// Trả về icon Phosphor phù hợp với từng loại thông báo
function getNotificationIcon(type: number): string {
  switch (type) {
    case 0: return "ph-duotone ph-calendar-check";
    case 1: return "ph-duotone ph-stethoscope";
    case 2: return "ph-duotone ph-receipt";
    case 3: return "ph-duotone ph-star";
    case 4: return "ph-duotone ph-info";
    default: return "ph-duotone ph-bell";
  }
}

// Định dạng thời gian tương đối: vừa xong, X phút/giờ/ngày/tháng trước
function formatRelativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60000);

  if (minutes < 1) return "Vừa xong";
  if (minutes < 60) return `${minutes} phút trước`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;

  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} ngày trước`;

  const months = Math.floor(days / 30);
  return `${months} tháng trước`;
}

// Định dạng ngày giờ đầy đủ để hiện tooltip
function formatFullDate(dateStr: string): string {
  return new Date(dateStr).toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

type FilterType = "all" | "unread" | "read";

export default function NotificationsPage() {
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [markingAllRead, setMarkingAllRead] = useState(false);
  const [filter, setFilter] = useState<FilterType>("all");

  // Tải toàn bộ danh sách thông báo của bệnh nhân
  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getMyNotifications();
      setNotifications(res.data?.data ?? []);
    } catch {
      toast.error("Không thể tải danh sách thông báo");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchNotifications();
  }, [fetchNotifications]);

  // Đánh dấu một thông báo là đã đọc khi bấm vào
  // Thông báo cần chọn giờ tái khám: mở thẳng modal chọn giờ của đúng lịch trong Lịch hẹn của tôi
  const openFollowUpPick = (notification: NotificationItem) => {
    if (notification.notificationType === 4 && notification.referenceId
        && notification.title.toLowerCase().includes("tái khám")) {
      navigate(`/patient/bookings?pick=${notification.referenceId}`);
    }
  };

  const handleMarkRead = async (notification: NotificationItem) => {
    openFollowUpPick(notification);
    if (notification.read) return;
    try {
      await markAsRead(notification.notificationId);
      setNotifications((prev) =>
        prev.map((item) =>
          item.notificationId === notification.notificationId
            ? { ...item, read: true }
            : item,
        ),
      );
    } catch {
      toast.error("Không thể đánh dấu đã đọc");
    }
  };

  // Đánh dấu toàn bộ thông báo là đã đọc
  const handleMarkAllRead = async () => {
    const hasUnread = notifications.some((n) => !n.read);
    if (!hasUnread) return;

    setMarkingAllRead(true);
    try {
      await markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      toast.success("Đã đánh dấu tất cả là đã đọc");
    } catch {
      toast.error("Có lỗi xảy ra, vui lòng thử lại");
    } finally {
      setMarkingAllRead(false);
    }
  };

  // Lọc danh sách theo tab đang chọn
  const filtered = notifications.filter((n) => {
    if (filter === "unread") return !n.read;
    if (filter === "read") return n.read;
    return true;
  });

  const unreadCount = notifications.filter((n) => !n.read).length;

  const filterTabs: { key: FilterType; label: string }[] = [
    { key: "all", label: `Tất cả (${notifications.length})` },
    { key: "unread", label: `Chưa đọc (${unreadCount})` },
    { key: "read", label: `Đã đọc (${notifications.length - unreadCount})` },
  ];

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      <PageHeader
        title="Thông báo"
        subtitle="Toàn bộ thông báo hệ thống gửi đến bạn"
        breadcrumb={[
          { label: "Trang chủ", href: "/patient/profiles" },
          { label: "Thông báo" },
        ]}
        action={
          unreadCount > 0 ? (
            <button
              onClick={handleMarkAllRead}
              disabled={markingAllRead}
              className="btn btn-secondary text-sm"
            >
              {markingAllRead ? (
                <span className="flex items-center gap-2">
                  <i className="ph-bold ph-circle-notch animate-spin text-base" />
                  Đang xử lý...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <i className="ph-bold ph-checks text-base" />
                  Đọc tất cả
                </span>
              )}
            </button>
          ) : undefined
        }
      />

      {/* Tab lọc */}
      <div className="mt-6 flex gap-1 rounded-xl border border-neutral-200 bg-neutral-50 p-1">
        {filterTabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilter(tab.key)}
            className={`flex-1 rounded-lg py-2 text-xs font-medium transition-all duration-150 ${
              filter === tab.key
                ? "bg-surface-raised text-dental-700 shadow-xs"
                : "text-neutral-500 hover:text-neutral-700"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Danh sách thông báo */}
      <div className="mt-4">
        {loading ? (
          /* Skeleton loading */
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="flex gap-4 rounded-2xl border border-neutral-200 bg-surface-raised p-4"
              >
                <div className="h-10 w-10 shrink-0 animate-pulse rounded-xl bg-neutral-200" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-1/4 animate-pulse rounded bg-neutral-200" />
                  <div className="h-4 w-3/4 animate-pulse rounded bg-neutral-200" />
                  <div className="h-3 w-full animate-pulse rounded bg-neutral-200" />
                  <div className="h-3 w-1/3 animate-pulse rounded bg-neutral-200" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          /* Empty state */
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 py-20 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-100 mx-auto mb-2">
              <i className="ph-duotone ph-bell-slash text-xl text-neutral-400" />
            </div>
            <p className="text-sm font-medium text-neutral-600">
              {filter === "unread" ? "Bạn đã đọc hết thông báo" : "Chưa có thông báo nào"}
            </p>
            <p className="mt-1 text-xs text-neutral-400">
              {filter === "unread"
                ? "Tất cả thông báo đã được đánh dấu là đã đọc"
                : "Thông báo về lịch hẹn và thanh toán sẽ xuất hiện tại đây"}
            </p>
            {filter !== "all" && (
              <button
                onClick={() => setFilter("all")}
                className="mt-4 text-xs font-medium text-dental-600 hover:underline"
              >
                Xem tất cả thông báo
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((notification) => (
              <button
                key={notification.notificationId}
                onClick={() => handleMarkRead(notification)}
                className={`flex w-full gap-4 rounded-2xl border p-4 text-left transition-all duration-150 ${
                !notification.read
                ? "border-dental-200 bg-dental-50/50 hover:bg-dental-50"
                : "border-neutral-200 bg-surface-raised hover:bg-neutral-50"
                }`}
              >
                {/* Icon loại thông báo */}
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    !notification.read
                      ? "bg-dental-100"
                      : "bg-neutral-100"
                  }`}
                >
                  <i
                    className={`${getNotificationIcon(notification.notificationType)} text-xl ${
                      !notification.read
                        ? "text-dental-600"
                        : "text-neutral-400"
                    }`}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  {/* Badge loại + dot chưa đọc */}
                  <div className="mb-1.5 flex items-center gap-2">
                    <span className={`badge ${getNotificationTypeColor(notification.notificationType)}`}>
                      {getNotificationTypeLabel(notification.notificationType)}
                    </span>
                    {!notification.read && (
                      <span className="h-1.5 w-1.5 rounded-full bg-dental-500" />
                    )}
                  </div>

                  {/* Tiêu đề */}
                  <p
                    className={`text-sm leading-snug ${
                      !notification.read
                        ? "font-medium text-neutral-900"
                        : "font-medium text-neutral-700"
                    }`}
                  >
                    {notification.title}
                  </p>

                  {/* Nội dung đầy đủ — không cắt trên trang này */}
                  <p className="mt-1 text-xs leading-relaxed text-neutral-500">
                    {notification.content}
                  </p>

                  {/* Thời gian */}
                  <p
                    title={formatFullDate(notification.createdAt)}
                    className="mt-2 text-xs text-neutral-400"
                  >
                    {formatRelativeTime(notification.createdAt)}
                  </p>
                </div>

                {/* Trạng thái đã đọc */}
                <div className="shrink-0 pt-1">
                  {!notification.read ? (
                    <span
                      title="Chưa đọc"
                      className="block h-2 w-2 rounded-full bg-dental-500"
                    />
                  ) : (
                    <i className="ph-duotone ph-check-circle text-base text-neutral-300" />
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Nút quay lại */}
      <div className="mt-6 text-center">
        <button
          onClick={() => navigate(-1)}
          className="text-xs font-medium text-neutral-400 hover:text-neutral-600"
        >
          <i className="ph-bold ph-arrow-left mr-1 text-xs" />
          Quay lại
        </button>
      </div>
    </div>
  );
}
