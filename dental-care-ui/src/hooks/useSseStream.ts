import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import useAuthStore from "../store/authStore";

export interface BookingSseEvent {
  type: "BOOKING_CREATED" | "PAYMENT_COMPLETED" | "BOOKING_CHECKED_IN" | "PATIENT_CALLED" | "BOOKING_CANCELLED" | "ARRIVALS_CHANGED";
  bookingId: string;
  newStatus: string;
}

export interface AvailabilitySignalSseEvent {
  type: "AVAILABILITY_SIGNAL_CHANGED";
  doctorStaffId: string;
}

export interface NotificationSseEvent {
  type: "NOTIFICATIONS_CHANGED";
}

export type SseStreamEvent = BookingSseEvent | AvailabilitySignalSseEvent | NotificationSseEvent;

interface StreamCallbacks {
  enabled?: boolean;
  onEvent: (event: SseStreamEvent) => void;
  onFirstOpen: () => void;
  onReconnect: () => void;
}

// Giữ một EventSource cho component và luôn dùng callback mới nhất sau mỗi render.
export function useSseStream({ enabled = true, onEvent, onFirstOpen, onReconnect }: StreamCallbacks) {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const sourceRef = useRef<EventSource | null>(null);
  const callbacksRef = useRef({ onEvent, onFirstOpen, onReconnect });

  // Cập nhật callback mới nhất sau commit, chạy trước mọi effect nên stream không dùng callback cũ.
  useLayoutEffect(() => {
    callbacksRef.current = { onEvent, onFirstOpen, onReconnect };
  });

  // Cho phép luồng đăng xuất chủ động đóng stream trước khi auth state cập nhật.
  const closeStream = useCallback(() => {
    sourceRef.current?.close();
    sourceRef.current = null;
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !enabled) {
      closeStream();
      return;
    }
    const source = new EventSource("/api/events/stream", { withCredentials: true });
    sourceRef.current = source;
    let opened = false;
    source.onopen = () => {
      if (!opened) {
        opened = true;
        callbacksRef.current.onFirstOpen();
      } else {
        callbacksRef.current.onReconnect();
      }
    };
    source.onmessage = (message) => {
      try {
        const value: unknown = JSON.parse(message.data);
        if (!value || typeof value !== "object") return;
        const event = value as Record<string, unknown>;
        if (event.type === "NOTIFICATIONS_CHANGED") {
          callbacksRef.current.onEvent({ type: event.type });
          return;
        }
        if (event.type === "AVAILABILITY_SIGNAL_CHANGED") {
          if (typeof event.doctorStaffId === "string") {
            callbacksRef.current.onEvent({ type: event.type, doctorStaffId: event.doctorStaffId });
          }
          return;
        }
        if (typeof event.type === "string" && typeof event.bookingId === "string"
          && typeof event.newStatus === "string") {
          callbacksRef.current.onEvent(event as unknown as BookingSseEvent);
        }
      } catch {
        // Comment ping và dữ liệu lỗi không phải sự kiện nghiệp vụ.
      }
    };
    // EventSource tự reconnect; onerror không cung cấp mã HTTP để xác định 401.
    source.onerror = () => {};
    return () => {
      source.close();
      if (sourceRef.current === source) sourceRef.current = null;
    };
  }, [isAuthenticated, enabled, closeStream]);

  return { closeStream };
}
