import { useState } from "react";
import { Stethoscope, CalendarCheck, Clock } from "lucide-react";
import HistoryTab from "./HistoryTab";
import UpcomingTab from "./UpcomingTab";
import TreatmentPlansTab from "./TreatmentPlansTab";

type TabKey = "history" | "plans" | "upcoming";

const TABS: { key: TabKey; label: string; icon: React.ReactNode }[] = [
  { key: "upcoming", label: "Lịch hẹn sắp tới",    icon: <Clock size={14} /> },
  { key: "history",  label: "Lịch sử khám",         icon: <Stethoscope size={14} /> },
  { key: "plans",    label: "Kế hoạch điều trị",    icon: <CalendarCheck size={14} /> },
];

// Trang hồ sơ sức khỏe bệnh nhân: tab switcher giữa lịch hẹn sắp tới, lịch sử khám và kế hoạch điều trị
export default function MedicalHistoryPage() {
  const [activeTab, setActiveTab] = useState<TabKey>("upcoming");
  // Key để force re-mount UpcomingTab sau khi hủy/dời lịch thành công
  const [upcomingKey, setUpcomingKey] = useState(0);

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div>
        <h1 className="page-title">Hồ sơ sức khỏe</h1>
        <p className="page-subtitle">Lịch hẹn, lịch sử khám và kế hoạch điều trị của bạn</p>
      </div>

      {/* Tab switcher */}
      <div className="flex gap-1 border-b border-neutral-200 overflow-x-auto">
        {TABS.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={[
              "flex items-center gap-1.5 px-4 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap",
              activeTab === tab.key
                ? "border-dental-500 text-dental-600"
                : "border-transparent text-neutral-500 hover:text-neutral-700",
            ].join(" ")}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "upcoming" && (
        <UpcomingTab
          key={upcomingKey}
          onChanged={() => setUpcomingKey(k => k + 1)}
        />
      )}
      {activeTab === "history" && <HistoryTab />}
      {activeTab === "plans"   && <TreatmentPlansTab />}
    </div>
  );
}
