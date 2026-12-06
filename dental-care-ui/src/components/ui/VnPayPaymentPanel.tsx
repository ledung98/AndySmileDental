// Khối thu VNPay tại quầy: tạo mã, hiển thị QR hoặc mở trang VNPay, đếm ngược và tự dò trạng thái.
// Khi giao dịch đang chờ, hiện thêm đường dẫn VNPay chỉ đọc và nút mở trang để người demo bấm thanh toán bằng thẻ test sandbox.
// Đường dẫn này dùng cho demo tại quầy, không gửi cho khách; khách thật vẫn thanh toán bằng cách quét mã.
// Mã VNPay sống 2 phút (vnpay.expiry-minutes ở Backend, chung cho quầy và bệnh nhân), hết hạn thì tự tạo mã mới,
// tối đa MAX_AUTO_RENEW lần liên tiếp.
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  getVnPayStatus,
  reconcileCashierVnPay,
  startCashierVnPay,
  type PaymentStartResponse,
  type VnPayChannel,
  type VnPayStatus,
} from "../../api/paymentApi";
import { getErrorMessage } from "../../utils/errorUtils";

interface VnPayPaymentPanelProps {
  invoiceId: string;
  channel: VnPayChannel;
  // Gọi khi Backend xác nhận Invoice đã PAID qua IPN hoặc đối soát.
  onPaid: () => void;
}

interface Attempt {
  payment: PaymentStartResponse;
  status: VnPayStatus;
}

const POLL_MS = 3000;
// Giới hạn số lần tự tạo lại liên tiếp để không sinh giao dịch mãi khi quầy bỏ quên màn hình.
const MAX_AUTO_RENEW = 5;

const STATUS_TEXT: Record<VnPayStatus, string> = {
  PENDING: "Đang chờ khách thanh toán",
  SUCCESS: "Đã thanh toán",
  FAILED: "Giao dịch thất bại",
  CANCELLED: "Giao dịch đã hủy",
  EXPIRED: "Mã đã hết hạn",
};

// Tạo hàm cập nhật trạng thái cho giao dịch hiện tại, dùng với setAttempt.
const withStatus = (next: VnPayStatus) => (current: Attempt | null) =>
  current ? { ...current, status: next } : current;

// Định dạng số mili giây còn lại thành mm:ss.
function formatRemain(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export default function VnPayPaymentPanel({ invoiceId, channel, onPaid }: VnPayPaymentPanelProps) {
  // Giao dịch tạo gần nhất trong phiên modal, giữ cả kênh để biết có cần renew khi đổi kênh.
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const onPaidRef = useRef(onPaid);

  useEffect(() => {
    onPaidRef.current = onPaid;
  }, [onPaid]);

  // Chỉ hiển thị giao dịch thuộc kênh đang chọn; đổi kênh thì thu ngân phải tạo mã mới.
  const active = attempt && attempt.payment.channel === channel ? attempt : null;
  const remainMs = active ? new Date(active.payment.expiresAt).getTime() - now : 0;
  const status: VnPayStatus | null = active
    ? active.status === "PENDING" && remainMs <= 0 ? "EXPIRED" : active.status
    : null;
  const pendingReference = status === "PENDING" ? active?.payment.requestReference ?? null : null;
  const expiredReference = status === "EXPIRED" ? active?.payment.requestReference ?? null : null;
  // Số lần tự tạo lại liên tiếp; bấm tay thì đếm lại từ 0.
  const [autoRenewCount, setAutoRenewCount] = useState(0);
  const autoRenewing = status === "EXPIRED" && autoRenewCount < MAX_AUTO_RENEW;
  // Cửa sổ trang VNPay của kênh APP, giữ lại để lần tự tạo mã mới chuyển cửa sổ đó sang URL mới.
  const vnpayWindowRef = useRef<Window | null>(null);

  // Tạo giao dịch. Bấm tay ở kênh APP thì mở cửa sổ trước khi gọi API để trình duyệt không chặn popup;
  // tự tạo lại thì không mở cửa sổ mới, chỉ dùng lại cửa sổ cũ nếu còn mở.
  const create = async (auto = false) => {
    if (busy) return;
    setAutoRenewCount((count) => (auto ? count + 1 : 0));
    const renew = attempt !== null && attempt.payment.channel !== channel;
    let win: Window | null = null;
    if (channel === "APP_QR") {
      if (auto) {
        const current = vnpayWindowRef.current;
        win = current && !current.closed ? current : null;
      } else {
        win = window.open("about:blank", "_blank");
        vnpayWindowRef.current = win;
      }
    }
    setBusy(true);
    try {
      const { data } = await startCashierVnPay(invoiceId, channel, renew);
      setAttempt({ payment: data.data, status: "PENDING" });
      setNow(Date.now());
      if (win) {
        win.opener = null;
        win.location.href = data.data.paymentUrl;
      }
    } catch (err) {
      if (!auto) win?.close();
      // Tự tạo lại thất bại thì dừng tự động, hiện nút Tạo mã mới cho thu ngân bấm tay.
      if (auto) setAutoRenewCount(MAX_AUTO_RENEW);
      toast.error(getErrorMessage(err, "Không thể tạo mã thanh toán VNPay"));
    } finally {
      setBusy(false);
    }
  };

  const createRef = useRef(create);
  useEffect(() => {
    createRef.current = create;
  });

  // Mã hết hạn thì tự tạo mã mới, mỗi mã hết hạn chỉ kích hoạt một lần.
  const autoRenewedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!expiredReference || autoRenewCount >= MAX_AUTO_RENEW) return;
    if (autoRenewedRef.current === expiredReference) return;
    autoRenewedRef.current = expiredReference;
    void createRef.current(true);
  }, [expiredReference, autoRenewCount]);

  // Đồng hồ đếm ngược theo expiresAt do Backend trả về.
  useEffect(() => {
    if (!pendingReference) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [pendingReference]);

  // Dò trạng thái do Backend ghi nhận sau IPN, không tin dữ liệu phía trình duyệt.
  useEffect(() => {
    if (!pendingReference) return;
    const id = window.setInterval(async () => {
      try {
        const { data } = await getVnPayStatus(pendingReference, true);
        // Hóa đơn đã PAID là đủ, kể cả khi IPN đến muộn cho một mã cũ đã được tự tạo lại.
        if (data.data.invoiceStatus === 2) {
          setAttempt(withStatus("SUCCESS"));
          toast.success("VNPay đã xác nhận thanh toán.");
          onPaidRef.current();
        } else if (data.data.status !== "PENDING") {
          setAttempt(withStatus(data.data.status));
        }
      } catch {
        // Lỗi mạng tạm thời, lượt dò sau sẽ thử lại.
      }
    }, POLL_MS);
    return () => window.clearInterval(id);
  }, [pendingReference]);

  // Khi IPN chậm, thu ngân yêu cầu Backend hỏi trực tiếp VNPay qua QueryDR.
  const reconcile = async () => {
    if (!pendingReference || busy) return;
    setBusy(true);
    try {
      const { data } = await reconcileCashierVnPay(pendingReference);
      if (data.data.status === "SUCCESS" && data.data.invoiceStatus === 2) {
        setAttempt(withStatus("SUCCESS"));
        toast.success("Đối soát thành công, hóa đơn đã được thanh toán.");
        onPaidRef.current();
      } else {
        toast.info("Trạng thái sau đối soát: " + STATUS_TEXT[data.data.status]);
      }
    } catch (err) {
      toast.error(getErrorMessage(err, "Chưa thể đối soát VNPay"));
    } finally {
      setBusy(false);
    }
  };

  const ended = status === "EXPIRED" || status === "FAILED" || status === "CANCELLED";

  return (
    <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-4 space-y-3">
      <p className="text-xs text-teal-800">
        Hệ thống tự xác nhận khi VNPay báo thành công. Có thể bấm Đóng để phục vụ khách khác,
        hóa đơn tự chuyển sang Đã thu khi khách trả xong.
      </p>

      {!active && (
        <button type="button" className="btn btn-primary btn-sm w-full" disabled={busy} onClick={() => create()}>
          {busy ? "Đang tạo mã..." : channel === "APP_QR" ? "Mở trang VNPay cho khách quét" : "Tạo mã QR thanh toán"}
        </button>
      )}

      {active && status && (
        <div className="flex flex-col items-center gap-3">
          {channel === "LINK" && active.payment.qrImage && !ended && (
            <img
              src={active.payment.qrImage}
              alt="Mã QR thanh toán VNPay"
              className="w-48 h-48 rounded-xl border border-neutral-200 bg-white p-2"
            />
          )}
          {channel === "LINK" && !ended && (
            <p className="text-xs text-neutral-600 text-center">
              Khách mở camera điện thoại quét mã để vào trang thanh toán VNPay.
            </p>
          )}
          {channel === "APP_QR" && !ended && (
            <p className="text-xs text-neutral-600 text-center">
              Trang VNPay đã mở ở cửa sổ mới. Xoay màn hình về phía khách để quét mã bằng app ngân hàng.
            </p>
          )}

          {status === "PENDING" && (
            <div className="w-full space-y-1">
              <label htmlFor="vnpay-demo-url" className="text-xs font-medium text-neutral-700">
                Đường dẫn thanh toán VNPay (dùng để demo, không gửi cho khách)
              </label>
              <input
                id="vnpay-demo-url"
                type="text"
                readOnly
                value={active.payment.paymentUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="w-full rounded-lg border border-neutral-200 bg-white px-2 py-1.5 text-xs text-neutral-700"
              />
            </div>
          )}

          <div className="flex items-center gap-2 text-sm">
            <span className={autoRenewing ? "badge badge-neutral" : ended ? "badge badge-warning" : status === "SUCCESS" ? "badge badge-success" : "badge badge-neutral"}>
              {autoRenewing ? "Mã hết hạn, đang tạo mã mới" : STATUS_TEXT[status]}
            </span>
            {status === "PENDING" && (
              <span className="font-medium tabular-nums text-teal-800">{formatRemain(remainMs)}</span>
            )}
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            {status === "PENDING" && (
              <button type="button" className="btn btn-secondary btn-sm" disabled={busy}
                onClick={() => window.open(active.payment.paymentUrl, "_blank", "noopener,noreferrer")}>
                Mở trang VNPay
              </button>
            )}
            {status === "PENDING" && (
              <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={reconcile}>
                Đối soát VNPay
              </button>
            )}
            {ended && !autoRenewing && (
              <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => create()}>
                Tạo mã mới
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
