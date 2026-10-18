// Trang quản lý lễ tân / thu ngân — dùng chung StaffManagementBase với tab receptionist
import { StaffManagementBase } from "./DoctorManagementPage";

export default function StaffManagementPage() {
  return <StaffManagementBase initialTab="receptionist" />;
}
