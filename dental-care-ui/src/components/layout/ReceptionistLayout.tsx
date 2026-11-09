import { useState, useEffect } from "react";
import AppSidebar, { type NavGroup } from "./shared/AppSidebar";
import AppHeader from "./header/AppHeader";
import PageTransition from "./shared/PageTransition";
import useAuthStore from "../../store/authStore";
import { getMyReceptionistProfile } from "../../api/receptionistApi";

const navGroups: NavGroup[] = [
  {
    label: "Nghiệp vụ",
    items: [
      {
        path: "/receptionist/dashboard",
        label: "Tổng quan",
        icon: "ph-squares-four",
      },
      {
        path: "/receptionist/checkin",
        label: "Tiếp nhận bệnh nhân",
        icon: "ph-clipboard-text",
      },
      {
        path: "/receptionist/walkin",
        label: "Khách không hẹn trước",
        icon: "ph-user-plus",
      },
      {
        path: "/receptionist/cashier",
        label: "Thu ngân",
        icon: "ph-cash-register",
      },
      {
        path: "/receptionist/patients",
        label: "Bệnh nhân",
        icon: "ph-users",
      },
      {
        path: "/receptionist/long-term-patients",
        label: "Điều trị dài hạn",
        icon: "ph-list-checks",
      },
    ],
  },
];

export default function ReceptionistLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [staffName, setStaffName] = useState<string>("Lễ tân");
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  // Gọi API lấy tên lễ tân để hiển thị trên header và sidebar
  useEffect(() => {
    if (!isAuthenticated) return;

    async function fetchProfile() {
      try {
        const res = await getMyReceptionistProfile();
        if (res.data?.data?.fullName) {
          setStaffName(res.data.data.fullName);
        }
      } catch (err) {
        console.error("Không thể tải thông tin hồ sơ lễ tân:", err);
      }
    }

    fetchProfile();
  }, [isAuthenticated]);

  return (
    <div className="flex h-screen overflow-hidden bg-[var(--color-surface)] text-neutral-800 dark:text-neutral-100 transition-colors duration-300 font-sans antialiased">
      {/* SIDEBAR */}
      <AppSidebar
        navGroups={navGroups}
        userName={staffName}
        roleLabel="Lễ tân"
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={collapsed}
        onCollapsedChange={setCollapsed}
      />

      <div
        className={`flex flex-1 flex-col overflow-y-auto w-full transition-all duration-300 ${
          collapsed ? "md:pl-16" : "md:pl-64"
        }`}
      >
        {/* HEADER */}
        <AppHeader
          userName={staffName}
          roleLabel="Lễ tân"
          role="RECEPTIONIST"
          profilePath="/receptionist/profile"
          onOpenSidebar={() => setSidebarOpen(true)}
        />

        {/* NỘI DUNG TRANG */}
        <main className="flex-1 p-6 bg-[var(--color-surface)]">
          <PageTransition />
        </main>
      </div>
    </div>
  );
}
