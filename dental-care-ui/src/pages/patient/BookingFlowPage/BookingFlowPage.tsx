import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import useAuthStore from "../../../store/authStore";
import { getErrorMessage } from "../../../utils/errorUtils";
import {
  getPublicServices,
  getPublicDoctors,
  getPublicSlots,
  getMyProfiles,
  createPatientBooking,
} from "../../../api/bookingPublicApi";
import type {
  DentalServiceItem,
  AvailableDoctorItem,
  AvailableSlotItem,
  PatientProfileResponse,
  BookingResult,
} from "../../../api/bookingPublicApi";

import { todayIso, fmtTime } from "./bookingFlowConstants";
import { loadBookingDraft, clearBookingDraft } from "./bookingFlowDraft";
import BookingFlowStepBar from "./BookingFlowStepBar";
import BookingFlowStep1Service from "./BookingFlowStep1Service";
import BookingFlowStep2Doctor from "./BookingFlowStep2Doctor";
import BookingFlowStep3Slot from "./BookingFlowStep3Slot";
import BookingFlowStep4Confirm from "./BookingFlowStep4Confirm";
import BookingFlowSuccess from "./BookingFlowSuccess";
import BookingFlowLoginModal from "./BookingFlowLoginModal";

export default function BookingFlowPage() {
  const navigate = useNavigate();
  const { isAuthenticated, role } = useAuthStore();
  const isPatient = isAuthenticated && role === "PATIENT";

  // Đọc query param doctorId — trường hợp bệnh nhân bấm vào bác sĩ cụ thể từ Landing page
  const [searchParams, setSearchParams] = useSearchParams();
  const preselectedDoctorId = searchParams.get("doctorId");

  // State điều hướng bước hiện tại (0=dịch vụ, 1=bác sĩ, 2=slot, 3=xác nhận)
  const [step, setStep] = useState(0);

  // Bước 1: dịch vụ
  const [services, setServices] = useState<DentalServiceItem[]>([]);
  const [selectedService, setSelectedService] = useState<DentalServiceItem | null>(null);
  const [departmentFilter, setDepartmentFilter] = useState<string>("");
  const [serviceSearch, setServiceSearch] = useState<string>("");

  // Bước 2: ngày + bác sĩ
  const [workDate, setWorkDate] = useState<string>(todayIso());
  const [doctors, setDoctors] = useState<AvailableDoctorItem[]>([]);
  const [, setSelectedDoctorId] = useState<string | null>(null);
  const [selectedDoctorName, setSelectedDoctorName] = useState<string | null>(null);
  const [doctorSearch, setDoctorSearch] = useState<string>("");

  // Bước 3: slot
  const [slots, setSlots] = useState<AvailableSlotItem[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<AvailableSlotItem | null>(null);
  const [slotSessionFilter, setSlotSessionFilter] = useState<"all" | "morning" | "afternoon" | "evening">("all");
  const [slotAvailableOnly, setSlotAvailableOnly] = useState(false);

  // Bước 4: xác nhận
  const [profiles, setProfiles] = useState<PatientProfileResponse[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState<string>("");
  const [note, setNote] = useState<string>("");

  // Loading / submitting chung
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Modal đăng nhập inline
  const [showLoginModal, setShowLoginModal] = useState(false);
  // Dịch vụ khách bấm khi chưa đăng nhập: giữ lại để chọn tiếp ngay sau khi đăng nhập xong
  const [pendingService, setPendingService] = useState<DentalServiceItem | null>(null);

  // Card chứa các bước: dùng để cuộn lên đầu và chuyển focus khi đổi bước
  const cardRef = useRef<HTMLDivElement>(null);
  const stepContentRef = useRef<HTMLDivElement>(null);
  const firstRenderRef = useRef(true);

  // Kết quả booking — khi có giá trị thì hiển thị màn hình thành công
  const [bookingResult, setBookingResult] = useState<BookingResult | null>(null);

  // Load danh sách dịch vụ khi mount
  const fetchServices = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getPublicServices();
      setServices(res.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể tải danh sách dịch vụ"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setTimeout(fetchServices, 0);
  }, [fetchServices]);

  // Load bác sĩ theo dịch vụ và ngày
  const fetchDoctors = useCallback(async () => {
    if (!selectedService || !workDate) return;
    setLoading(true);
    try {
      const res = await getPublicDoctors(selectedService.serviceId, workDate);
      setDoctors(res.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể tải danh sách bác sĩ"));
    } finally {
      setLoading(false);
    }
  }, [selectedService, workDate]);

  // Load hồ sơ bệnh nhân khi vào bước 4
  const fetchProfiles = useCallback(async () => {
    if (!isPatient) return;
    try {
      const res = await getMyProfiles();
      const active = res.data.data.filter((p) => !p.deleted);
      setProfiles(active);
      const def = active.find((p) => p.defaultProfile) ?? active[0];
      if (def) setSelectedProfileId(def.patientProfileId);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể tải hồ sơ bệnh nhân"));
    }
  }, [isPatient]);

  // Khôi phục draft đặt lịch sau khi bệnh nhân tạo hồ sơ xong và quay lại
  useEffect(() => {
    if (!isPatient) return;
    const draft = loadBookingDraft();
    if (!draft) return;
    const timer = setTimeout(() => {
      setSelectedService(draft.selectedService);
      setSelectedSlot(draft.selectedSlot);
      setNote(draft.note);
      setStep(3);
      fetchProfiles();
      clearBookingDraft();
      toast.success("Đã khôi phục lựa chọn đặt lịch trước đó");
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPatient]);

  // Đổi bước: nếu đầu card đã trôi khỏi màn hình thì cuộn lên, rồi đưa focus vào nội dung bước mới
  useEffect(() => {
    if (firstRenderRef.current) {
      firstRenderRef.current = false;
      return;
    }
    const card = cardRef.current;
    if (card && card.getBoundingClientRect().top < 0) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      card.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
    }
    stepContentRef.current?.focus({ preventScroll: true });
  }, [step]);

  // Xử lý chọn dịch vụ ở bước 1
  const handleSelectService = (svc: DentalServiceItem) => {
    if (!isPatient) {
      // Chưa đăng nhập: mở modal đăng nhập và nhớ dịch vụ vừa bấm
      setPendingService(svc);
      setShowLoginModal(true);
      return;
    }
    setSelectedService(svc);
    setSelectedDoctorId(null);
    setSelectedDoctorName(null);
    setSelectedSlot(null);
    setTimeout(async () => {
      setLoading(true);
      try {
        const res = await getPublicDoctors(svc.serviceId, workDate);
        setDoctors(res.data.data);
      } catch (err) {
        toast.error(getErrorMessage(err, "Không thể tải danh sách bác sĩ"));
      } finally {
        setLoading(false);
      }
    }, 0);
    setStep(1);
  };

  // Xử lý đổi ngày ở bước 2: truyền thẳng ngày mới vào API vì fetchDoctors vẫn giữ workDate cũ trong closure
  const handleDateChange = (val: string) => {
    setWorkDate(val);
    setSelectedDoctorId(null);
    setSelectedDoctorName(null);
    setSelectedSlot(null);
    if (!selectedService || !val) return;
    const serviceId = selectedService.serviceId;
    setTimeout(async () => {
      setLoading(true);
      try {
        const res = await getPublicDoctors(serviceId, val);
        setDoctors(res.data.data);
      } catch (err) {
        toast.error(getErrorMessage(err, "Không thể tải danh sách bác sĩ"));
      } finally {
        setLoading(false);
      }
    }, 0);
  };

  // Chọn bác sĩ ở bước 2 — lưu thêm tên để hiển thị breadcrumb
  const handleSelectDoctor = (staffId: string | null, doctorName?: string) => {
    setSelectedDoctorId(staffId);
    setSelectedDoctorName(staffId === null ? "Bất kỳ bác sĩ" : (doctorName ?? null));
    setSelectedSlot(null);
    setTimeout(async () => {
      if (!selectedService) return;
      setLoading(true);
      try {
        const res = await getPublicSlots(
          selectedService.serviceId,
          workDate,
          staffId ?? undefined
        );
        setSlots(res.data.data);
        setStep(2);
      } catch (err) {
        toast.error(getErrorMessage(err, "Không thể tải danh sách slot"));
      } finally {
        setLoading(false);
      }
    }, 0);
  };

  // Đăng nhập xong từ modal: tiếp tục với dịch vụ khách đã bấm trước đó
  useEffect(() => {
    if (!isPatient || !pendingService) return;
    const svc = pendingService;
    setPendingService(null);
    handleSelectService(svc);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPatient, pendingService]);

  // Đặt lịch mới từ trang thành công: đưa toàn bộ luồng về bước 1
  const handleRestart = () => {
    setBookingResult(null);
    setSelectedService(null);
    setSelectedDoctorId(null);
    setSelectedDoctorName(null);
    setSelectedSlot(null);
    setNote("");
    setWorkDate(todayIso());
    setStep(0);
    window.scrollTo({ top: 0 });
  };

  // Tự động chọn bác sĩ preselect từ Landing page
  useEffect(() => {
    if (!preselectedDoctorId || step !== 1 || doctors.length === 0) return;
    const match = doctors.find((d) => d.staffId === preselectedDoctorId);
    setSearchParams({}, { replace: true });
    if (match) {
      handleSelectDoctor(match.staffId, match.fullName);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doctors, step]);

  // Chọn slot ở bước 3
  const handleSelectSlot = (slot: AvailableSlotItem) => {
    setSelectedSlot(slot);
    setTimeout(fetchProfiles, 0);
    setStep(3);
  };

  // Submit booking
  const handleSubmit = async () => {
    if (!selectedService || !selectedSlot || !isPatient) return;
    if (!selectedProfileId) {
      toast.error("Vui lòng chọn hồ sơ bệnh nhân");
      return;
    }
    setSubmitting(true);
    try {
      const bookingType = selectedService.serviceType === 3 ? 0 : 1;
      const res = await createPatientBooking({
        doctorScheduleId: bookingType === 0 ? undefined : selectedSlot.doctorScheduleId,
        workDate: bookingType === 0 ? selectedSlot.workDate : undefined,
        patientProfileId: selectedProfileId,
        serviceId: selectedService.serviceId,
        bookingType,
        note: note || undefined,
      });
      setBookingResult(res.data.data);
      toast.success("Đặt lịch thành công!");
    } catch (err) {
      toast.error(getErrorMessage(err, "Đặt lịch thất bại"), { duration: 8000 });
    } finally {
      setSubmitting(false);
    }
  };

  if (bookingResult) {
    return (
      <BookingFlowSuccess
        bookingResult={bookingResult}
        durationMinutes={selectedService?.durationMinutes}
        onRestart={handleRestart}
      />
    );
  }

  const loginModal = showLoginModal ? (
    <BookingFlowLoginModal
      onSuccess={() => setShowLoginModal(false)}
      onClose={() => {
        setShowLoginModal(false);
        setPendingService(null);
      }}
    />
  ) : null;

  // Tóm tắt lựa chọn hiển thị ở breadcrumb strip — chỉ hiện từ bước 1 trở đi
  const hasBreadcrumb = step >= 1 && (selectedService || selectedSlot);
  const breadcrumbDate = selectedSlot
    ? new Date(selectedSlot.workDate + "T00:00:00").toLocaleDateString("vi-VN")
    : workDate
    ? new Date(workDate + "T00:00:00").toLocaleDateString("vi-VN")
    : null;

  return (
    <div className="min-h-screen bg-neutral-50">
      {loginModal}

      {/* Hero — gradient dental-900 xuống dental-950, py-12 cho đủ breathe */}
      <div className="bg-gradient-to-b from-dental-900 to-dental-950 pt-4 pb-16">
        {/* Nút về trang chủ nằm ở header riêng — không trong card step */}
        <div className="max-w-3xl mx-auto px-4 mb-6">
          <button
            className="flex items-center gap-1.5 text-dental-200 hover:text-white text-sm font-medium transition-colors"
            onClick={() => navigate("/")}
          >
            <ArrowLeft size={15} />
            Về trang chủ
          </button>
        </div>

        <div className="max-w-3xl mx-auto px-4 text-center">
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-white/10 text-dental-100 mb-3">
            Đặt lịch trực tuyến
          </span>
          <h1 className="text-2xl md:text-3xl font-medium text-white tracking-tight">
            Đặt lịch khám nha khoa
          </h1>
          <p className="mt-2 text-sm text-dental-200/70">
            Chọn dịch vụ, bác sĩ và khung giờ phù hợp với bạn
          </p>
        </div>
      </div>

      {/* Card chứa StepBar + content — nổi lên từ hero */}
      <div className="max-w-3xl mx-auto px-4 -mt-10 mb-12" ref={cardRef}>
        <div className="bg-white rounded-2xl shadow-sm border border-neutral-100 overflow-hidden">

          {/* StepBar block */}
          <div className="px-6 pt-6 pb-4 border-b border-neutral-100">
            <BookingFlowStepBar current={step} />
          </div>

          {/* Context breadcrumb — hiện tên dịch vụ/bác sĩ/ngày đã chọn để người dùng không quên */}
          {hasBreadcrumb && (
            <div className="px-6 py-2.5 bg-dental-50/60 border-b border-dental-100 dark:bg-dental-500/10 dark:border-dental-500/20 flex flex-wrap items-center gap-x-4 gap-y-1">
              {selectedService && (
                <span className="text-xs text-neutral-500 flex items-center gap-1">
                  <span className="text-neutral-400">Dịch vụ:</span>
                  <span className="font-medium text-dental-700 dark:text-dental-200">{selectedService.serviceName}</span>
                </span>
              )}
              {selectedDoctorName && (
                <span className="text-xs text-neutral-500 flex items-center gap-1">
                  <span className="text-neutral-400">Bác sĩ:</span>
                  <span className="font-medium text-dental-700 dark:text-dental-200">{selectedDoctorName}</span>
                </span>
              )}
              {breadcrumbDate && step >= 2 && (
                <span className="text-xs text-neutral-500 flex items-center gap-1">
                  <span className="text-neutral-400">Ngày:</span>
                  <span className="font-medium text-dental-700 dark:text-dental-200">{breadcrumbDate}</span>
                </span>
              )}
              {selectedSlot && step === 3 && (
                <span className="text-xs text-neutral-500 flex items-center gap-1">
                  <span className="text-neutral-400">Giờ:</span>
                  <span className="font-medium text-dental-700 dark:text-dental-200">
                    {fmtTime(selectedSlot.startTime)}
                  </span>
                </span>
              )}
            </div>
          )}

          {/* Step content: nhận focus khi đổi bước để trình đọc màn hình đọc nội dung mới */}
          <div className="p-6 outline-none" ref={stepContentRef} tabIndex={-1}>
            {step === 0 && (
              <BookingFlowStep1Service
                isPatient={isPatient}
                loading={loading}
                services={services}
                departmentFilter={departmentFilter}
                setDepartmentFilter={setDepartmentFilter}
                serviceSearch={serviceSearch}
                setServiceSearch={setServiceSearch}
                onSelectService={handleSelectService}
                onLoginRequest={() => setShowLoginModal(true)}
              />
            )}

            {step === 1 && selectedService && (
              <BookingFlowStep2Doctor
                loading={loading}
                doctors={doctors}
                workDate={workDate}
                doctorSearch={doctorSearch}
                setDoctorSearch={setDoctorSearch}
                onDateChange={handleDateChange}
                onFetchDoctors={fetchDoctors}
                onSelectDoctor={handleSelectDoctor}
                onBack={() => setStep(0)}
              />
            )}

            {step === 2 && selectedService && (
              <BookingFlowStep3Slot
                loading={loading}
                slots={slots}
                slotSessionFilter={slotSessionFilter}
                setSlotSessionFilter={setSlotSessionFilter}
                slotAvailableOnly={slotAvailableOnly}
                setSlotAvailableOnly={setSlotAvailableOnly}
                onSelectSlot={handleSelectSlot}
                onBack={() => setStep(1)}
              />
            )}

            {step === 3 && selectedService && selectedSlot && (
              <BookingFlowStep4Confirm
                selectedService={selectedService}
                selectedSlot={selectedSlot}
                profiles={profiles}
                selectedProfileId={selectedProfileId}
                setSelectedProfileId={setSelectedProfileId}
                note={note}
                setNote={setNote}
                submitting={submitting}
                isPatient={isPatient}
                onSubmit={handleSubmit}
                onBack={() => setStep(2)}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
