import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import useAuthStore from "../../../store/authStore";
import { useSseStream } from "../../../hooks/useSseStream";
import {
  getMyNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  type NotificationItem,
} from "../../../api/notificationApi";
import useAutoLoad from "../../../hooks/useAutoLoad";

interface NotificationDropdownProps {
  // Chỉ bệnh nhân mới có notification thực; các role khác hiển thị rỗng
  isPatient: boolean;
}

// Chuyển ordinal loại thông báo thành nhãn tiếng Việt
function getNotificationTypeLabel(type: number): string {
  switch (type) {
    case 0:
      return "Lịch hẹn";
    case 1:
      return "Lịch khám";
    case 2:
      return "Thanh toán";
    case 3:
      return "Đánh giá";
    case 4:
      return "Hệ thống";
    default:
      return "Thông báo";
  }
}

// Trả về class badge chuẩn tương ứng loại thông báo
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

export default function NotificationDropdown({ isPatient }: NotificationDropdownProps) {
  const { isAuthenticated } = useAuthStore();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const isAuthenticatedRef = useRef(isAuthenticated);
  const countRequestId = useRef(0);
  const listRequestId = useRef(0);

  useEffect(() => {
    isAuthenticatedRef.current = isAuthenticated;
  }, [isAuthenticated]);

  // Lấy số lượng thông báo chưa đọc, chỉ gọi API khi là bệnh nhân
  const fetchUnreadCount = useCallback(async () => {
    if (!isAuthenticatedRef.current) return;
    if (!isPatient) {
      setUnreadCount(0);
      return;
    }
    const requestId = ++countRequestId.current;
    try {
      const res = await getUnreadCount();
      if (requestId === countRequestId.current && isAuthenticatedRef.current) {
        setUnreadCount(res.data?.data ?? 0);
      }
    } catch {
      // Giữ số hiện tại khi mạng lỗi; lần mở lại stream sẽ đồng bộ lại.
    }
  }, [isPatient]);

  // Đọc lại danh sách từ API, bỏ qua response cũ khi nhiều tín hiệu đến sát nhau.
  const fetchNotifications = useCallback(async () => {
    if (!isAuthenticatedRef.current || !isPatient) return;
    const requestId = ++listRequestId.current;
    try {
      const res = await getMyNotifications();
      if (requestId === listRequestId.current && isAuthenticatedRef.current) {
        setNotifications(res.data?.data ?? []);
      }
    } catch {
      // Giữ danh sách hiện tại để lần kết nối lại có thể đồng bộ.
    }
  }, [isPatient]);

  // SSE chỉ là tín hiệu; số chưa đọc và nội dung luôn lấy từ API.
  useSseStream({
    enabled: isPatient,
    onEvent: (event) => {
      if (event.type !== "NOTIFICATIONS_CHANGED") return;
      void fetchUnreadCount();
      if (open) void fetchNotifications();
    },
    onFirstOpen: () => {
      void fetchUnreadCount();
      if (open) void fetchNotifications();
    },
    onReconnect: () => {
      void fetchUnreadCount();
      if (open) void fetchNotifications();
    },
  });

  // Tải lần đầu khi header xuất hiện; stream bù thay đổi xảy ra trước onopen.
  useAutoLoad(fetchUnreadCount);

  // Đóng dropdown khi click bên ngoài
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Mở dropdown và tải danh sách thông báo
  const handleToggle = async () => {
    const next = !open;
    setOpen(next);
    if (!next) return;

    if (!isPatient) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    void fetchNotifications();
  };

  // Thông báo cần chọn giờ tái khám: mở thẳng modal chọn giờ của đúng lịch trong Lịch hẹn của tôi
  const openFollowUpPick = (notification: NotificationItem) => {
    if (isPatient && notification.notificationType === 4 && notification.referenceId
        && notification.title.toLowerCase().includes("tái khám")) {
      setOpen(false);
      navigate(`/patient/bookings?pick=${notification.referenceId}`);
    }
  };

  // Đánh dấu một thông báo là đã đọc
  const handleMarkRead = async (notification: NotificationItem) => {
    openFollowUpPick(notification);
    if (notification.read || !isPatient) return;
    try {
      await markAsRead(notification.notificationId);
      ++listRequestId.current;
      setNotifications((prev) =>
        prev.map((item) =>
          item.notificationId === notification.notificationId
            ? { ...item, read: true }
            : item,
        ),
      );
      void fetchUnreadCount();
      void fetchNotifications();
    } catch {
      toast.error("Không thể đánh dấu đã đọc");
    }
  };

  // Đánh dấu toàn bộ thông báo là đã đọc
  const handleMarkAllRead = async () => {
    if (!isPatient) return;
    try {
      await markAllAsRead();
      ++listRequestId.current;
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      void fetchUnreadCount();
      void fetchNotifications();
      toast.success("Đã đánh dấu tất cả là đã đọc");
    } catch {
      toast.error("Có lỗi xảy ra");
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={handleToggle}
        className={`btn-icon relative ${open ? "active" : ""}`}
        aria-label="Thông báo"
      >
        <i className="ph-duotone ph-bell text-xl" />

        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex min-h-4.5 min-w-4.5 items-center justify-center rounded-full border-2 border-white bg-red-500 px-1 text-xs font-medium text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-[calc(100vw-2rem)] max-w-sm overflow-hidden rounded-2xl border border-neutral-200 bg-surface-raised shadow-xl dark:border-neutral-100">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-neutral-100 px-4 py-3">
            <div>
              <p className="text-sm font-medium text-neutral-900">
                Thông báo
              </p>
              {unreadCount > 0 && (
                <p className="mt-0.5 text-[11px] text-neutral-400">
                  {unreadCount} thông báo chưa đọc
                </p>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllRead}
                className="text-xs font-medium text-dental-600 hover:underline"
              >
                Đọc tất cả
              </button>
            )}
          </div>

          {/* Danh sách */}
          <div className="max-h-105 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-100 mx-auto mb-2">
                  <i className="ph-duotone ph-bell-slash text-xl text-neutral-400" />
                </div>
                <p className="text-sm font-medium text-neutral-600">
                  Chưa có thông báo
                </p>
                <p className="mt-1 text-xs text-neutral-400">
                  Bạn sẽ nhận được thông báo tại đây
                </p>

              </div>
            ) : (
              notifications.map((notification) => (
                <button
                  key={notification.notificationId}
                  onClick={() => handleMarkRead(notification)}
                  className={`flex w-full gap-3 border-b border-neutral-100 px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-neutral-50 ${
                    !notification.read ? "bg-dental-50/40" : ""
                  }`}
                >
                  <div className="pt-1.5">
                    {!notification.read ? (
                      <span className="block h-2 w-2 rounded-full bg-dental-500" />
                    ) : (
                      <span className="block h-2 w-2" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex items-center gap-2">
                      <span className={`badge ${getNotificationTypeColor(notification.notificationType)}`}>
                        {getNotificationTypeLabel(notification.notificationType)}
                      </span>
                    </div>

                    <p className="truncate text-sm font-medium text-neutral-800">
                      {notification.title}
                    </p>

                    <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-neutral-500">
                      {notification.content}
                    </p>

                    <p className="mt-1.5 text-xs text-neutral-400">
                      {formatRelativeTime(notification.createdAt)}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>

          {/* Footer — link xem tất cả thông báo */}
          {isPatient && (
            <div className="border-t border-neutral-100 px-4 py-2.5">
              <button
                onClick={() => {
                  setOpen(false);
                  navigate("/patient/notifications");
                }}
                className="flex w-full items-center justify-center gap-1.5 text-xs font-medium text-dental-600 transition-colors hover:text-dental-700"
              >
                Xem tất cả thông báo
                <i className="ph-bold ph-arrow-right text-xs" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
