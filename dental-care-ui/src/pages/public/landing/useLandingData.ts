// ── useLandingData (trang chủ v3) ──
// Hook tập trung dữ liệu của trang chủ, các section chỉ nhận qua props.
// Bác sĩ và bài viết dùng chung bộ nhớ tạm với menu header (publicSiteData), không gọi API hai lần.

import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getDoctorUpcomingSlots, getPublicServices } from "../../../api/bookingPublicApi";
import type { DentalServiceItem, DoctorUpcomingSlotItem } from "../../../api/bookingPublicApi";
import type { StaffResponse } from "../../../types/doctor";
import type { Article } from "../../../types/article";
import { saveBookingDraft } from "../../patient/BookingFlowPage/bookingFlowDraft";
import {
  groupDepartments,
  usePublicArticles,
  usePublicDoctors,
} from "../../../components/layout/shared/publicSiteData";

// Một dòng trên bảng giờ trống: giờ khám kèm hồ sơ bác sĩ
export interface BoardRow {
  doctor: StaffResponse;
  slot: DoctorUpcomingSlotItem;
}

export interface LandingData {
  services: DentalServiceItem[];
  loadingServices: boolean;
  doctors: StaffResponse[];
  loadingDoctors: boolean;
  departments: { name: string; total: number }[];
  board: BoardRow[];
  loadingBoard: boolean;
  articles: Article[];
  loadingArticles: boolean;
  // Chọn một giờ cụ thể: lưu nháp đặt lịch ở bước chọn giờ rồi mở trang đặt lịch, như khối lịch ở trang bác sĩ
  pickSlot: (row: BoardRow) => void;
}

const SLOT_DAYS = 7;

export function useLandingData(): LandingData {
  const navigate = useNavigate();
  const { data: doctors, loading: loadingDoctors } = usePublicDoctors();
  const { data: articles, loading: loadingArticles } = usePublicArticles();

  const [services, setServices] = useState<DentalServiceItem[]>([]);
  const [loadingServices, setLoadingServices] = useState(true);
  useEffect(() => {
    let cancelled = false;
    getPublicServices()
      .then((res) => { if (!cancelled) setServices(res.data?.data ?? []); })
      .catch(() => { /* lỗi thì bảng giá hiện trạng thái trống */ })
      .finally(() => { if (!cancelled) setLoadingServices(false); });
    return () => { cancelled = true; };
  }, []);

  // Giờ trống 7 ngày tới của từng bác sĩ; bác sĩ nào lỗi thì bỏ qua, không làm hỏng cả bảng
  const [board, setBoard] = useState<BoardRow[]>([]);
  const [loadingBoard, setLoadingBoard] = useState(true);
  useEffect(() => {
    if (loadingDoctors) return;
    let cancelled = false;
    Promise.all(
      doctors.map((d) =>
        getDoctorUpcomingSlots(d.staffId, SLOT_DAYS)
          .then((res) => (res.data?.data ?? []).map((slot) => ({ doctor: d, slot })))
          .catch(() => [] as BoardRow[]),
      ),
    ).then((lists) => {
      if (cancelled) return;
      const rows = lists
        .flat()
        .filter((r) => r.slot.remainingSlots > 0)
        .sort((a, b) =>
          (a.slot.workDate + a.slot.startTime).localeCompare(b.slot.workDate + b.slot.startTime),
        );
      setBoard(rows);
      setLoadingBoard(false);
    });
    return () => { cancelled = true; };
  }, [doctors, loadingDoctors]);

  const departments = useMemo(() => groupDepartments(doctors), [doctors]);

  const pickSlot = useCallback(
    (row: BoardRow) => {
      const svc = services.find((s) => s.serviceId === row.slot.serviceId);
      if (!svc) {
        navigate(`/booking?doctorId=${encodeURIComponent(row.doctor.staffId)}`);
        return;
      }
      saveBookingDraft({
        step: 3,
        selectedService: svc,
        doctorId: row.doctor.staffId,
        doctorName: row.doctor.fullName,
        workDate: row.slot.workDate,
        selectedSlot: row.slot,
      });
      navigate("/booking");
    },
    [services, navigate],
  );

  return {
    services,
    loadingServices,
    doctors,
    loadingDoctors,
    departments,
    board,
    loadingBoard,
    articles,
    loadingArticles,
    pickSlot,
  };
}

// Định dạng ngày ngắn "T2 07/12" cho bảng giờ và thẻ bác sĩ
const WEEKDAY = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
export function shortDay(iso: string) {
  const d = new Date(`${iso}T00:00:00`);
  return `${WEEKDAY[d.getDay()]} ${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
}
// "08:00:00" từ API thành "08:00"
export const hhmm = (t: string) => t.slice(0, 5);

// Kiểu nhóm của trang chủ bản cũ; các section cũ (ServicesSection, DoctorsSection) chưa gỡ vẫn import.
// Trang chủ v3 không dùng, xóa cùng các section cũ khi dọn.
export interface ServiceGroup {
  key: number;
  label: string;
  icon: string;
  accent: string;
  items: DentalServiceItem[];
}
export interface DoctorGroup {
  key: string;
  label: string;
  icon: string;
  accent: string;
  items: StaffResponse[];
}
