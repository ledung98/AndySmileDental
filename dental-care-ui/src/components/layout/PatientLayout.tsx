import { useState, useEffect } from "react";
import useAuthStore from "../../store/authStore";
import { getMyProfiles } from "../../api/bookingPublicApi";
import AppHeader from "./header/AppHeader";
import AppSidebar, { type NavGroup } from "./shared/AppSidebar";
import PageTransition from "./shared/PageTransition";

// Danh sách điều hướng dành cho bệnh nhân
const NAV_GROUPS: NavGroup[] = [
  {
    label: "Cá nhân",
    items: [
      { path: "/patient/home", label: "Tổng quan", icon: "ph-house" },
      { path: "/patient/profiles", label: "Hồ sơ bệnh nhân", icon: "ph-user-circle" },
      { path: "/patient/bookings", label: "Lịch hẹn sắp tới", icon: "ph-calendar-check" },
    ],
  },
  {
    label: "Hồ sơ y tế",
    items: [
      { path: "/patient/medical-history", label: "Lịch sử khám", icon: "ph-clock-counter-clockwise" },
      { path: "/patient/treatment-plans", label: "Kế hoạch điều trị", icon: "ph-notebook" },
    ],
  },
];

export default function PatientLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  // collapsed chỉ có hiệu lực trên desktop (md+)
  const [collapsed, setCollapsed] = useState(false);
  const [patientName, setPatientName] = useState<string>("Bệnh nhân");
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  // Lấy tên bệnh nhân từ hồ sơ chính để hiển thị trên header và sidebar
  useEffect(() => {
    if (!isAuthenticated) return;
    async function fetchProfile() {
      try {
        const res = await getMyProfiles();
        const profiles = res.data?.data ?? [];
        const main =
          profiles.find((p) => p.self) ??
          profiles.find((p) => p.defaultProfile) ??
          profiles[0];
        if (main?.fullName) setPatientName(main.fullName);
      } catch (err) {
        console.error("Không thể tải thông tin hồ sơ bệnh nhân:", err);
      }
    }
    fetchProfile();
  }, [isAuthenticated]);

  // Tự động đóng sidebar mobile khi resize sang desktop
  useEffect(() => {
    function handleResize() {
      if (window.innerWidth >= 768) setSidebarOpen(false);
    }
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Tính toán padding-left cho vùng nội dung theo trạng thái sidebar desktop
  const contentPadding = collapsed ? "md:pl-16" : "md:pl-64";

  return (
    <div className="flex h-screen overflow-hidden bg-[var(--color-surface)] text-neutral-800 dark:text-neutral-800 transition-colors duration-300">
      <AppSidebar
        navGroups={NAV_GROUPS}
        userName={patientName}
        roleLabel="Bệnh nhân"
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={collapsed}
        onCollapsedChange={setCollapsed}
      />

      {/* Vùng nội dung chính — padding trái đồng bộ với chiều rộng sidebar */}
      <div className={`flex-1 flex flex-col min-w-0 overflow-y-auto transition-all duration-300 ${contentPadding}`}>
        <AppHeader
          userName={patientName}
          role="PATIENT"
          roleLabel="Bệnh nhân"
          profilePath="/patient/profiles"
          onOpenSidebar={() => setSidebarOpen(true)}
        />

        <main className="flex-1">
          <PageTransition />
        </main>
      </div>
    </div>
  );
}
