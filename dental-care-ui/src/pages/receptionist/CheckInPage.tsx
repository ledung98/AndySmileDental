import { useSearchParams } from "react-router-dom";
import { ClipboardCheck, ListOrdered, ReceiptText } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import CashierPage from "../admin/operations/CashierPage";
import CheckInArrivalsView from "./CheckInPage/CheckInArrivalsView";
import CheckInQueueView from "./CheckInPage/CheckInQueueView";

type TabKey = "queue" | "arrivals" | "payments";

const TABS: { key: TabKey; label: string; icon: typeof ListOrdered }[] = [
  { key: "queue", label: "Hàng chờ", icon: ListOrdered },
  { key: "arrivals", label: "Xác nhận đến khám", icon: ClipboardCheck },
  { key: "payments", label: "Thanh toán", icon: ReceiptText },
];

interface CheckInPageProps {
  adminMode?: boolean;
}

// Điều hướng ba tác vụ lễ tân và chỉ gắn nội dung của tab đang được xem.
export default function CheckInPage({ adminMode = false }: CheckInPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const activeTab: TabKey = requestedTab === "arrivals" || requestedTab === "payments" || requestedTab === "queue"
    ? requestedTab
    : searchParams.has("bookingId") || searchParams.has("time") ? "arrivals" : "queue";

  const selectTab = (tab: TabKey) => {
    const next = new URLSearchParams(searchParams);
    next.set("tab", tab);
    setSearchParams(next);
  };

  return (
    <div className="space-y-5 animate-fadeIn">
      <PageHeader
        breadcrumb={[{ label: adminMode ? "Quản trị" : "Lễ tân" }, { label: "Vận hành trong ngày" }]}
        title={adminMode ? "Điều phối phòng khám" : "Vận hành trong ngày"}
        subtitle="Chọn tác vụ để xem đúng thông tin cần xử lý"
      />

      <nav aria-label="Tác vụ trong ngày" className="overflow-x-auto overflow-y-hidden border-b border-neutral-300">
        <div className="flex w-max items-end gap-1 px-1">
          {TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              aria-current={activeTab === key ? "page" : undefined}
              className={`relative top-px inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-t-xl border px-4 py-2 text-sm font-medium transition-colors ${
                activeTab === key
                  ? "border-neutral-300 border-b-surface-raised bg-surface-raised text-dental-700"
                  : "border-neutral-300 bg-surface-subtle text-neutral-600 hover:border-dental-300 hover:bg-dental-50 hover:text-dental-700"
              }`}
              onClick={() => selectTab(key)}
            >
              <Icon size={15} className="shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </nav>

      {activeTab === "queue" && <CheckInQueueView adminMode={adminMode} />}
      {activeTab === "arrivals" && <CheckInArrivalsView />}
      {activeTab === "payments" && <CashierPage embedded />}
    </div>
  );
}
