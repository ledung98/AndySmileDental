// ── useLandingData ──
// Hook tập trung toàn bộ state và data-fetching cho Landing Page.
// Các section chỉ nhận data qua props, không tự fetch.

import { useEffect, useState } from "react";
import { getPublicServices } from "../../../api/bookingPublicApi";
import type { DentalServiceItem } from "../../../api/bookingPublicApi";
import { getFeaturedDoctors } from "../../../api/landingApi";
import type { StaffResponse } from "../../../types/doctor";
import { SERVICE_TYPE_LABELS } from "../../../types/dentalService";
import {
  SERVICE_TYPE_ICON,
  SERVICE_TYPE_TAB_ACCENT,
  MAX_DOCTORS_DISPLAY,
  OFFERS,
  SLOGAN_INTERVAL,
  HERO_SLOGANS,
} from "./constants";

// Kiểu trả về của hook — các section destructure những gì cần
export interface LandingData {
  // Hero
  slogan: { line1: string; line2: string };
  sloganPhase: "in" | "out";
  // Services / bảng giá
  services: DentalServiceItem[];
  loadingServices: boolean;
  serviceGroups: ServiceGroup[];
  // Doctors
  doctors: StaffResponse[];
  loadingDoctors: boolean;
  doctorGroups: DoctorGroup[];
  // Offers
  activeOffer: number;
}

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

export function useLandingData(): LandingData {
  // ── Slogan xoay vòng hero ──
  const [sloganIdx, setSloganIdx] = useState(0);
  const [sloganPhase, setSloganPhase] = useState<"in" | "out">("in");

  useEffect(() => {
    const holdTimer = setTimeout(() => {
      setSloganPhase("out");
      const switchTimer = setTimeout(() => {
        setSloganIdx((prev) => (prev + 1) % HERO_SLOGANS.length);
        setSloganPhase("in");
      }, 400);
      return () => clearTimeout(switchTimer);
    }, SLOGAN_INTERVAL);
    return () => clearTimeout(holdTimer);
  }, [sloganIdx]);

  // ── Offer highlight luân phiên ──
  const [activeOffer, setActiveOffer] = useState(0);
  useEffect(() => {
    const t = setInterval(() => {
      setActiveOffer((prev) => (prev + 1) % OFFERS.length);
    }, 2500);
    return () => clearInterval(t);
  }, []);

  // ── Fetch services ──
  const [services, setServices] = useState<DentalServiceItem[]>([]);
  const [loadingServices, setLoadingServices] = useState(true);

  // ── Fetch doctors ──
  const [doctors, setDoctors] = useState<StaffResponse[]>([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);

  useEffect(() => {
    async function fetchServices() {
      try {
        const res = await getPublicServices();
        setServices(res.data?.data ?? []);
      } catch (err) {
        console.error("Không thể tải danh sách dịch vụ:", err);
      } finally {
        setLoadingServices(false);
      }
    }
    async function fetchDoctors() {
      try {
        const res = await getFeaturedDoctors();
        setDoctors(res.data?.data ?? []);
      } catch (err) {
        console.error("Không thể tải danh sách bác sĩ:", err);
      } finally {
        setLoadingDoctors(false);
      }
    }
    fetchServices();
    fetchDoctors();
  }, []);

  // ── Nhóm services theo serviceType ──
  const serviceGroups: ServiceGroup[] = Object.entries(
    services.reduce<Record<number, DentalServiceItem[]>>((acc, s) => {
      if (!acc[s.serviceType]) acc[s.serviceType] = [];
      acc[s.serviceType].push(s);
      return acc;
    }, {}),
  )
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([typeStr, items]) => {
      const type = Number(typeStr);
      return {
        key: type,
        label: SERVICE_TYPE_LABELS[type] ?? `Loại ${type}`,
        icon: SERVICE_TYPE_ICON[type] ?? "ph-duotone ph-tooth",
        accent: SERVICE_TYPE_TAB_ACCENT[type] ?? "border-dental-500 text-dental-700",
        items,
      };
    });

  // ── Nhóm doctors theo department ──
  const doctorGroups: DoctorGroup[] = Object.entries(
    doctors
      .slice(0, MAX_DOCTORS_DISPLAY)
      .reduce<Record<string, StaffResponse[]>>((acc, d) => {
        const dept = d.departmentName ?? "Bộ phận khác";
        if (!acc[dept]) acc[dept] = [];
        acc[dept].push(d);
        return acc;
      }, {}),
  ).map(([dept, items]) => ({
    key: dept,
    label: dept,
    icon: "ph-duotone ph-user-circle",
    accent: "border-dental-500 text-dental-700",
    items,
  }));

  return {
    slogan: HERO_SLOGANS[sloganIdx],
    sloganPhase,
    services,
    loadingServices,
    serviceGroups,
    doctors,
    loadingDoctors,
    doctorGroups,
    activeOffer,
  };
}
