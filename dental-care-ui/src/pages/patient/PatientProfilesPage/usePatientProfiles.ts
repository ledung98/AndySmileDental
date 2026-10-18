// Hook quản lý toàn bộ state và logic nghiệp vụ cho PatientProfilesPage
// Tách riêng để orchestrator chỉ lo layout, không chứa logic API

import { useState, useCallback, useEffect } from "react";
import { toast } from "sonner";
import api from "../../../api/axios";
import { getMyBookings, getMyProfiles } from "../../../api/bookingPublicApi";
import { getMyPatientTreatmentPlans } from "../../../api/treatmentPlanApi";
import { getErrorMessage } from "../../../utils/errorUtils";
import type { PatientProfileResponse, BookingResult } from "../../../api/bookingPublicApi";
import type { TreatmentPlanResponse } from "../../../types/treatmentPlan";
import { emptyForm, type ProfileForm } from "./patientProfilesConstants";

export interface UsePatientProfilesReturn {
  profiles: PatientProfileResponse[];
  bookings: BookingResult[];
  plans: TreatmentPlanResponse[];
  loading: boolean;
  selfProfile: PatientProfileResponse | null;
  activePlans: TreatmentPlanResponse[];
  showModal: boolean;
  editingId: string | null;
  form: ProfileForm;
  submitting: boolean;
  openCreate: () => void;
  openEdit: (p: PatientProfileResponse) => void;
  closeModal: () => void;
  setFormField: (field: keyof ProfileForm, val: string | number) => void;
  handleSubmit: () => Promise<void>;
  handleDelete: (id: string, isSelf: boolean) => Promise<void>;
  handleRestore: (id: string) => Promise<void>;
}

export function usePatientProfiles(): UsePatientProfilesReturn {
  const [profiles, setProfiles] = useState<PatientProfileResponse[]>([]);
  const [bookings, setBookings] = useState<BookingResult[]>([]);
  const [plans, setPlans] = useState<TreatmentPlanResponse[]>([]);
  const [loading, setLoading] = useState(true);

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProfileForm>(emptyForm());
  const [submitting, setSubmitting] = useState(false);

  // Hồ sơ "bản thân" dùng cho header trang
  const selfProfile = profiles.find((p) => p.self && !p.deleted) ?? profiles[0] ?? null;
  // Chỉ lọc kế hoạch đang ACTIVE (status=0)
  const activePlans = plans.filter((p) => p.status === 0);

  // Tải song song profiles + 5 booking gần nhất + kế hoạch điều trị
  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [profileRes, bookingRes, planRes] = await Promise.all([
        getMyProfiles(),
        getMyBookings({ page: 0, size: 5 }),
        getMyPatientTreatmentPlans(),
      ]);
      setProfiles(profileRes.data.data ?? []);
      setBookings(bookingRes.data.data?.content ?? []);
      setPlans(planRes.data.data ?? []);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không tải được dữ liệu hồ sơ."));
    } finally {
      setLoading(false);
    }
    // Setter từ useState luôn stable, không cần thêm dep
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Mở modal tạo hồ sơ mới
  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm());
    setShowModal(true);
  };

  // Mở modal chỉnh sửa hồ sơ đã có
  const openEdit = (p: PatientProfileResponse) => {
    setEditingId(p.patientProfileId);
    setForm({
      fullName: p.fullName ?? "",
      dateOfBirth: p.dateOfBirth ? String(p.dateOfBirth) : "",
      gender: p.gender ?? 2,
      phoneNumber: p.phoneNumber ?? "",
      email: p.email ?? "",
      identityNumber: p.identityNumber ?? "",
      bloodType: p.bloodType ?? "",
      allergyNote: p.allergyNote ?? "",
      medicalHistory: p.medicalHistory ?? "",
      relationshipType: p.relationshipType ?? 4,
      streetAddress: p.streetAddress ?? "",
    });
    setShowModal(true);
  };

  const closeModal = () => setShowModal(false);

  // Cập nhật 1 field trong form
  const setFormField = (field: keyof ProfileForm, val: string | number) =>
    setForm((prev) => ({ ...prev, [field]: val }));

  // Lưu tạo/sửa hồ sơ — validate tối thiểu trước khi gọi API
  const handleSubmit = async () => {
    if (!form.fullName.trim()) {
      toast.error("Họ tên không được để trống");
      return;
    }
    if (!form.dateOfBirth) {
      toast.error("Vui lòng nhập ngày sinh");
      return;
    }
    setSubmitting(true);
    try {
      if (editingId) {
        await api.put(`/patient/profiles/${editingId}`, form);
        toast.success("Cập nhật hồ sơ thành công");
      } else {
        await api.post("/patient/profiles", form);
        toast.success("Tạo hồ sơ thành công");
      }
      setShowModal(false);
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, "Lưu hồ sơ thất bại"));
    } finally {
      setSubmitting(false);
    }
  };

  // Xoá hồ sơ liên kết — hồ sơ SELF không được xoá
  const handleDelete = async (id: string, isSelf: boolean) => {
    if (isSelf) {
      toast.error("Không thể xoá hồ sơ bản thân.");
      return;
    }
    try {
      await api.delete(`/patient/profiles/${id}`);
      toast.success("Đã xoá hồ sơ");
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, "Xoá hồ sơ thất bại"));
    }
  };

  // Khôi phục hồ sơ đã xoá mềm
  const handleRestore = async (id: string) => {
    try {
      await api.patch(`/patient/profiles/${id}/restore`);
      toast.success("Đã khôi phục hồ sơ");
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, "Khôi phục thất bại"));
    }
  };

  return {
    profiles,
    bookings,
    plans,
    loading,
    selfProfile,
    activePlans,
    showModal,
    editingId,
    form,
    submitting,
    openCreate,
    openEdit,
    closeModal,
    setFormField,
    handleSubmit,
    handleDelete,
    handleRestore,
  };
}
