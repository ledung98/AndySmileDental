// Trang thu ngân — điều phối 4 tab, mỗi tab là container tự quản lý state và fetch riêng
import { useState } from "react";
import { useLocation } from "react-router-dom";
import PageHeader from "../../../components/ui/PageHeader";
import ServiceOrdersContainer from "./CashierPage/ServiceOrdersContainer";
import InvoiceContainer from "./CashierPage/InvoiceContainer";
import TreatmentPlanContainer from "./CashierPage/TreatmentPlanContainer";

type TabKey = "service-orders" | "pending" | "paid" | "treatment-plans";

const TAB_LABELS: Record<TabKey, string> = {
  "service-orders": "Yêu cầu thanh toán",
  pending: "Chờ thu",
  paid: "Đã thu",
  "treatment-plans": "Trả góp",
};

// Cho phép dùng nội dung thu ngân trong tab vận hành mà không lặp tiêu đề trang.
export default function CashierPage({ embedded = false }: { embedded?: boolean }) {
  const { pathname } = useLocation();
  // Xác định role hiện tại theo path để hiển thị breadcrumb đúng
  const roleLabel = pathname.startsWith("/receptionist") ? "Lễ tân" : "Quản trị";

  const [tab, setTab] = useState<TabKey>(embedded ? "pending" : "service-orders");

  return (
    <div className="space-y-5 animate-fadeIn">
      {!embedded && <PageHeader
        breadcrumb={[{ label: roleLabel }, { label: "Thu ngân" }]}
        title="Thu ngân"
        subtitle="Xử lý yêu cầu thanh toán, thu tiền hóa đơn và kế hoạch trả góp"
      />}

      {/* Thanh tab */}
      <div className="flex p-1 bg-neutral-100 rounded-xl w-fit">
        {(Object.keys(TAB_LABELS) as TabKey[]).map((key) => (
          <button
            key={key}
            className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-all ${
              tab === key
                ? "bg-surface-raised text-dental-700 shadow-sm"
                : "text-neutral-500 hover:text-neutral-700"
            }`}
            onClick={() => setTab(key)}
          >
            {TAB_LABELS[key]}
          </button>
        ))}
      </div>

      {/* Mỗi container tự lo state, fetch, filter, modal — không chia sẻ state với nhau */}
      {tab === "service-orders" && <ServiceOrdersContainer />}
      {tab === "pending" && <InvoiceContainer mode="pending" />}
      {tab === "paid" && <InvoiceContainer mode="paid" />}
      {tab === "treatment-plans" && <TreatmentPlanContainer />}
    </div>
  );
}
