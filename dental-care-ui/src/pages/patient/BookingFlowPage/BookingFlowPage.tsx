import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { isAxiosError } from "axios";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import useAuthStore from "../../../store/authStore";
import { getErrorMessage } from "../../../utils/errorUtils";
import { isSlotStarted } from "../../../utils/bookingUtils";
import {
  getPublicServices,
  getPublicDoctors,
  getPublicSlots,
  getPublicAvailability,
  getMyProfiles,
  getMyBookings,
  createPatientBooking,
} from "../../../api/bookingPublicApi";
import type {
  DentalServiceItem,
  AvailableDoctorItem,
  AvailableSlotItem,
  PatientProfileResponse,
  BookingResult,
} from "../../../api/bookingPublicApi";

import { loadBookingDraft, saveBookingDraft, clearBookingDraft } from "./bookingFlowDraft";
import { addDays, fmtLongDate, fmtTimeRange, todayLocalIso } from "./bookingFlowDates";
import BookingFlowStepBar from "./BookingFlowStepBar";
import BookingFlowStep1Service from "./BookingFlowStep1Service";
import BookingFlowStep2Doctor from "./BookingFlowStep2Doctor";
import BookingFlowStep3Slot from "./BookingFlowStep3Slot";
import BookingFlowStep4Confirm from "./BookingFlowStep4Confirm";
import type { SlotConflict } from "./BookingFlowStep4Confirm";
import BookingFlowSummary from "./BookingFlowSummary";
import BookingFlowSuccess from "./BookingFlowSuccess";
import BookingFlowLoginModal from "./BookingFlowLoginModal";
import { runAfterEffect } from "../../../hooks/useAutoLoad";
import { isExamFeeService } from "../../../utils/examFee";

const ANY_DOCTOR = "Bất kỳ bác sĩ";

// Khung còn đặt được: còn chỗ và chưa tới giờ
const isBookable = (s: AvailableSlotItem) => s.remainingSlots > 0 && !isSlotStarted(s.workDate, s.startTime);
const minutesOf = (t: string) => parseInt(t.slice(0, 2), 10) * 60 + parseInt(t.slice(3, 5), 10);

export default function BookingFlowPage() {
  const navigate = useNavigate();
  const { isAuthenticated, role } = useAuthStore();
  const isPatient = isAuthenticated && role === "PATIENT";

  // Bệnh nhân bấm vào bác sĩ cụ thể từ trang chủ
  const [searchParams, setSearchParams] = useSearchParams();
  const preselectedDoctorId = searchParams.get("doctorId");

  // 0 = dịch vụ, 1 = bác sĩ và ngày, 2 = khung giờ, 3 = xác nhận
  const [step, setStep] = useState(0);

  const [services, setServices] = useState<DentalServiceItem[]>([]);
  const [selectedService, setSelectedService] = useState<DentalServiceItem | null>(null);
  const [departmentFilter, setDepartmentFilter] = useState<string>("");
  const [serviceSearch, setServiceSearch] = useState<string>("");

  const [workDate, setWorkDate] = useState<string>(todayLocalIso());
  const [doctors, setDoctors] = useState<AvailableDoctorItem[]>([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState<string | null>(null);
  const [selectedDoctorName, setSelectedDoctorName] = useState<string | null>(null);
  const [doctorSearch, setDoctorSearch] = useState<string>("");

  const [slots, setSlots] = useState<AvailableSlotItem[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<AvailableSlotItem | null>(null);

  const [profiles, setProfiles] = useState<PatientProfileResponse[]>([]);
  const [profileLocks, setProfileLocks] = useState<Record<string, string>>({});
  const [selectedProfileId, setSelectedProfileId] = useState<string>("");
  const [note, setNote] = useState<string>("");
  const [conflict, setConflict] = useState<SlotConflict | null>(null);

  const [loadingServices, setLoadingServices] = useState(true);
  const [loadingDoctors, setLoadingDoctors] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [showLoginModal, setShowLoginModal] = useState(false);
  // Dịch vụ khách bấm khi chưa đăng nhập: giữ lại để chọn tiếp ngay sau khi đăng nhập
  const [pendingService, setPendingService] = useState<DentalServiceItem | null>(null);

  const [bookingResult, setBookingResult] = useState<BookingResult | null>(null);

  // Cùng một lựa chọn thì dùng lại Idempotency-Key, bấm lại do mạng chập chờn không tạo lịch trùng
  const idemRef = useRef<{ payload: string; key: string } | null>(null);
  const restoredRef = useRef(false);

  const cardRef = useRef<HTMLDivElement>(null);
  const stepContentRef = useRef<HTMLDivElement>(null);
  const firstRenderRef = useRef(true);

  // Danh sách dịch vụ, chỉ tải một lần nên loadingServices khởi tạo sẵn là true
  useEffect(() => {
    let cancelled = false;
    getPublicServices()
      // Phí khám chỉ dùng ở màn hình khám, bệnh nhân không đặt lịch theo dịch vụ này
      .then((res) => { if (!cancelled) setServices(res.data.data.filter((s) => !isExamFeeService(s))); })
      .catch((err) => toast.error(getErrorMessage(err, "Không thể tải danh sách dịch vụ")))
      .finally(() => { if (!cancelled) setLoadingServices(false); });
    return () => { cancelled = true; };
  }, []);

  // Bước 1: bác sĩ nhận lịch ngày đã chọn
  useEffect(() => {
    if (step !== 1 || !selectedService || !workDate) return;
    let cancelled = false;
    const serviceId = selectedService.serviceId;
    const stop = runAfterEffect(() => {
      setLoadingDoctors(true);
      getPublicDoctors(serviceId, workDate)
        .then((res) => { if (!cancelled) setDoctors(res.data.data); })
        .catch((err) => toast.error(getErrorMessage(err, "Không thể tải danh sách bác sĩ")))
        .finally(() => { if (!cancelled) setLoadingDoctors(false); });
    });
    return () => { cancelled = true; stop(); };
  }, [step, selectedService, workDate]);

  // Bước 2: khung giờ của bác sĩ (hoặc mọi bác sĩ) trong ngày đã chọn
  useEffect(() => {
    if (step !== 2 || !selectedService || !workDate) return;
    let cancelled = false;
    const serviceId = selectedService.serviceId;
    const stop = runAfterEffect(() => {
      setLoadingSlots(true);
      getPublicSlots(serviceId, workDate, selectedDoctorId ?? undefined)
        .then((res) => { if (!cancelled) setSlots(res.data.data); })
        .catch((err) => toast.error(getErrorMessage(err, "Không thể tải danh sách khung giờ")))
        .finally(() => { if (!cancelled) setLoadingSlots(false); });
    });
    return () => { cancelled = true; stop(); };
  }, [step, selectedService, workDate, selectedDoctorId]);

  // Hồ sơ và lịch đang mở của từng hồ sơ: dùng để khoá sẵn hồ sơ đã có lịch (mỗi hồ sơ một lịch chờ khám)
  const fetchProfilesAndLocks = useCallback(async () => {
    if (!isPatient) return;
    try {
      const [profileRes, bookingRes] = await Promise.all([
        getMyProfiles(),
        getMyBookings({ size: 100 }),
      ]);
      const today = todayLocalIso();
      const locks: Record<string, string> = {};
      bookingRes.data.data.content
        .filter((b) => (b.bookingStatus === 0 || b.bookingStatus === 1) && b.workDate && b.workDate >= today)
        .forEach((b) => {
          const current = locks[b.patientProfileId];
          if (!current || b.workDate < current) locks[b.patientProfileId] = b.workDate;
        });
      const active = profileRes.data.data.filter((p) => !p.deleted);
      setProfiles(active);
      setProfileLocks(locks);
      setSelectedProfileId((prev) => {
        if (prev && active.some((p) => p.patientProfileId === prev) && !locks[prev]) return prev;
        const open = active.filter((p) => !locks[p.patientProfileId]);
        return (open.find((p) => p.defaultProfile) ?? open[0])?.patientProfileId ?? "";
      });
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể tải hồ sơ bệnh nhân"));
    }
  }, [isPatient]);

  useEffect(() => {
    if (step !== 3) return;
    return runAfterEffect(() => { void fetchProfilesAndLocks(); });
  }, [step, fetchProfilesAndLocks]);

  // Khôi phục bản nháp (tải lại trang, hoặc quay về từ trang tạo hồ sơ); khung đã hết chỗ thì cho chọn lại
  useEffect(() => runAfterEffect(() => {
    if (!isPatient || restoredRef.current) return;
    restoredRef.current = true;
    const draft = loadBookingDraft();
    if (!draft) return;
    setSelectedService(draft.selectedService);
    setSelectedDoctorId(draft.doctorId);
    setSelectedDoctorName(draft.doctorName);
    setWorkDate(draft.workDate < todayLocalIso() ? todayLocalIso() : draft.workDate);
    if (draft.note) setNote(draft.note);
    const slot = draft.selectedSlot;
    if (draft.step >= 3 && slot) {
      getPublicSlots(draft.selectedService.serviceId, slot.workDate, draft.doctorId ?? undefined)
        .then((res) => {
          const fresh = res.data.data.find((s) => s.doctorScheduleId === slot.doctorScheduleId);
          if (fresh && isBookable(fresh)) {
            setSelectedSlot(fresh);
            setStep(3);
            toast.success("Đã khôi phục lựa chọn đặt lịch trước đó");
          } else {
            setStep(2);
            toast.warning("Khung giờ đã chọn trước đó không còn trống, vui lòng chọn lại");
          }
        })
        .catch(() => setStep(2));
    } else {
      setStep(Math.min(draft.step, 2));
    }
  }), [isPatient]);

  // Tự lưu bản nháp ở mọi bước (không kèm ghi chú)
  useEffect(() => {
    if (!isPatient || !selectedService || step < 1 || bookingResult) return;
    saveBookingDraft({
      step,
      selectedService,
      doctorId: selectedDoctorId,
      doctorName: selectedDoctorName,
      workDate,
      selectedSlot,
    });
  }, [isPatient, step, selectedService, selectedDoctorId, selectedDoctorName, workDate, selectedSlot, bookingResult]);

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

  const handleSelectService = (svc: DentalServiceItem) => {
    if (!isPatient) {
      setPendingService(svc);
      setShowLoginModal(true);
      return;
    }
    if (selectedService?.serviceId !== svc.serviceId) {
      setSelectedDoctorId(null);
      setSelectedDoctorName(null);
      setSelectedSlot(null);
      setDoctors([]);
      setWorkDate(todayLocalIso());
    }
    setSelectedService(svc);
    setConflict(null);
    setStep(1);
  };

  // Đăng nhập xong từ modal: tiếp tục với dịch vụ khách đã bấm; chỉ đổi state nên xử lý ngay lúc render
  if (isPatient && pendingService) {
    setPendingService(null);
    handleSelectService(pendingService);
  }

  const handleDateChange = (date: string) => {
    if (date === workDate) return;
    setWorkDate(date);
    setSelectedSlot(null);
  };

  const handleSelectDoctor = (staffId: string | null, doctorName?: string) => {
    setSelectedDoctorId(staffId);
    setSelectedDoctorName(staffId === null ? ANY_DOCTOR : (doctorName ?? null));
    setSelectedSlot(null);
    setStep(2);
  };

  // Bác sĩ chọn sẵn từ trang chủ: có trong danh sách ngày đang xem thì chọn luôn
  useEffect(() => {
    if (!preselectedDoctorId || step !== 1 || doctors.length === 0) return;
    const match = doctors.find((d) => d.staffId === preselectedDoctorId);
    if (!match) return;
    return runAfterEffect(() => {
      setSearchParams({}, { replace: true });
      handleSelectDoctor(match.staffId, match.fullName);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doctors, step]);

  const handleSelectSlot = (slot: AvailableSlotItem) => {
    setSelectedSlot(slot);
    setConflict(null);
    setStep(3);
  };

  // "Đổi" ở cột tóm tắt hoặc bấm bước đã xong trên thanh bước
  const goToStep = (target: number) => {
    if (target >= step) return;
    setConflict(null);
    setStep(target);
  };

  // Khung vừa hết chỗ: tìm tối đa 3 khung gần giờ đã chọn, cùng bác sĩ trước, rồi mọi bác sĩ, rồi ngày gần nhất
  const findAlternatives = async (service: DentalServiceItem, slot: AvailableSlotItem) => {
    const picked: AvailableSlotItem[] = [];
    const add = (list: AvailableSlotItem[]) => {
      list
        .filter((s) => isBookable(s) && s.doctorScheduleId !== slot.doctorScheduleId
          && !picked.some((p) => p.doctorScheduleId === s.doctorScheduleId))
        .sort((a, b) => Math.abs(minutesOf(a.startTime) - minutesOf(slot.startTime))
          - Math.abs(minutesOf(b.startTime) - minutesOf(slot.startTime)))
        .forEach((s) => { if (picked.length < 3) picked.push(s); });
    };
    try {
      add((await getPublicSlots(service.serviceId, slot.workDate, selectedDoctorId ?? undefined)).data.data);
      if (picked.length < 3 && selectedDoctorId) {
        add((await getPublicSlots(service.serviceId, slot.workDate)).data.data);
      }
      if (picked.length < 3) {
        const summary = (await getPublicAvailability(service.serviceId, addDays(slot.workDate, 1),
          addDays(slot.workDate, 30), selectedDoctorId ?? undefined)).data.data;
        if (summary.earliestDate) {
          add((await getPublicSlots(service.serviceId, summary.earliestDate, selectedDoctorId ?? undefined)).data.data);
        }
      }
    } catch {
      // Không tìm được gợi ý thì để bệnh nhân tự chọn lại ở bước khung giờ
    }
    return picked;
  };

  const handlePickAlternative = (alt: AvailableSlotItem) => {
    setSelectedSlot(alt);
    setWorkDate(alt.workDate);
    if (selectedDoctorId && alt.doctorStaffId !== selectedDoctorId) {
      setSelectedDoctorId(null);
      setSelectedDoctorName(ANY_DOCTOR);
    }
    setConflict(null);
  };

  const handleCreateProfile = () => {
    if (!selectedService) return;
    saveBookingDraft({
      step: 3,
      selectedService,
      doctorId: selectedDoctorId,
      doctorName: selectedDoctorName,
      workDate,
      selectedSlot,
      note,
    });
    navigate("/patient/profiles");
  };

  const handleSubmit = async () => {
    if (!selectedService || !selectedSlot || !isPatient) return;
    if (!selectedProfileId) {
      toast.error("Vui lòng chọn hồ sơ bệnh nhân");
      return;
    }
    const payload = {
      // Gửi đúng khung bệnh nhân đã chọn cho mọi loại lịch, kể cả tư vấn
      doctorScheduleId: selectedSlot.doctorScheduleId,
      workDate: selectedSlot.workDate,
      patientProfileId: selectedProfileId,
      serviceId: selectedService.serviceId,
      bookingType: selectedService.serviceType === 3 ? 0 : 1,
      note: note.trim() || undefined,
    };
    const payloadKey = JSON.stringify(payload);
    if (!idemRef.current || idemRef.current.payload !== payloadKey) {
      idemRef.current = { payload: payloadKey, key: crypto.randomUUID() };
    }
    setSubmitting(true);
    try {
      const res = await createPatientBooking(payload, idemRef.current.key);
      idemRef.current = null;
      clearBookingDraft();
      setBookingResult(res.data.data);
      toast.success("Đặt lịch thành công!");
    } catch (err) {
      const message = getErrorMessage(err, "Đặt lịch thất bại");
      const status = isAxiosError(err) ? err.response?.status : undefined;
      if (status === 409 && message.includes("đầy")) {
        // Khung vừa hết chỗ: không tự đổi, gợi ý khung thay thế và giữ hồ sơ, ghi chú
        const slot = selectedSlot;
        setConflict({ time: slot.startTime.slice(0, 5), loading: true, alternatives: [] });
        // Hồ sơ người thân có thể vừa được đặt ở tab khác: tải lại để khoá đúng
        fetchProfilesAndLocks();
        const alternatives = await findAlternatives(selectedService, slot);
        setConflict({ time: slot.startTime.slice(0, 5), loading: false, alternatives });
      } else if (status === 409 && message.includes("Hồ sơ")) {
        // Hồ sơ vừa có lịch ở nơi khác (tab khác): tải lại để khoá hồ sơ đó
        toast.error(message, { duration: 8000 });
        fetchProfilesAndLocks();
      } else {
        toast.error(message, { duration: 8000 });
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Đặt lịch mới từ trang thành công: về bước 1
  const handleRestart = () => {
    setBookingResult(null);
    setSelectedService(null);
    setSelectedDoctorId(null);
    setSelectedDoctorName(null);
    setSelectedSlot(null);
    setNote("");
    setWorkDate(todayLocalIso());
    setStep(0);
    window.scrollTo({ top: 0 });
  };

  // Đặt cùng khung cho người thân: giữ dịch vụ, bác sĩ, khung giờ, về bước xác nhận để chọn hồ sơ khác
  const handleBookForOther = () => {
    setBookingResult(null);
    setNote("");
    setSelectedProfileId("");
    setStep(3);
    fetchProfilesAndLocks();
    window.scrollTo({ top: 0 });
  };

  if (bookingResult) {
    return (
      <BookingFlowSuccess
        bookingResult={bookingResult}
        durationMinutes={selectedService?.durationMinutes}
        onRestart={handleRestart}
        onBookForOther={handleBookForOther}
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

  const showSummary = step >= 1 && !!selectedService;

  return (
    <div className="min-h-screen bg-neutral-50">
      {loginModal}

      <div className="bg-gradient-to-b from-dental-900 to-dental-950 pt-4 pb-16">
        <div className="max-w-6xl mx-auto px-4 mb-6">
          <button
            type="button"
            className="flex items-center gap-1.5 text-dental-200 hover:text-white text-sm font-medium transition-colors"
            onClick={() => navigate("/")}
          >
            <ArrowLeft size={15} />
            Về trang chủ
          </button>
        </div>
        <div className="max-w-6xl mx-auto px-4 text-center">
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-white/10 text-dental-100 mb-3">
            Đặt lịch trực tuyến
          </span>
          <h1 className="text-2xl md:text-3xl font-medium text-white tracking-tight">Đặt lịch khám nha khoa</h1>
          <p className="mt-2 text-sm text-dental-200/70">Chọn dịch vụ, bác sĩ và khung giờ phù hợp với bạn</p>
        </div>
      </div>

      <div
        ref={cardRef}
        className={[
          "mx-auto px-4 -mt-10 mb-12",
          showSummary ? "max-w-6xl grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] items-start" : "max-w-4xl",
        ].join(" ")}
      >
        <div className="bg-white rounded-2xl shadow-sm border border-neutral-100 min-w-0">
          <div className="px-6 pt-6 pb-4 border-b border-neutral-100">
            <BookingFlowStepBar current={step} onStepClick={goToStep} />
          </div>

          {/* Điện thoại: dải tóm tắt ngắn ở bước 1 và 2 (bước xác nhận đã có tóm tắt riêng) */}
          {showSummary && step < 3 && (
            <div className="lg:hidden px-6 py-2.5 bg-dental-50/60 border-b border-dental-100 dark:bg-dental-500/10 dark:border-dental-500/20 text-xs text-neutral-600 flex flex-wrap gap-x-3 gap-y-1">
              <span className="font-medium text-dental-700 dark:text-dental-200">{selectedService?.serviceName}</span>
              {selectedDoctorName && step >= 2 && <span>{selectedDoctorName}</span>}
              {workDate && step >= 1 && <span>{fmtLongDate(workDate)}</span>}
              {selectedSlot && (
                <span>{fmtTimeRange(selectedSlot.startTime, selectedSlot.endTime, selectedService?.durationMinutes)}</span>
              )}
            </div>
          )}

          {/* Nội dung bước: nhận focus khi đổi bước để trình đọc màn hình đọc nội dung mới */}
          <div className="p-6 outline-none" ref={stepContentRef} tabIndex={-1}>
            {step === 0 && (
              <BookingFlowStep1Service
                isPatient={isPatient}
                loading={loadingServices}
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
                service={selectedService}
                loading={loadingDoctors}
                doctors={doctors}
                workDate={workDate}
                selectedDoctorId={selectedDoctorId}
                doctorSearch={doctorSearch}
                setDoctorSearch={setDoctorSearch}
                onDateChange={handleDateChange}
                onSelectDoctor={handleSelectDoctor}
                onBack={() => setStep(0)}
              />
            )}

            {step === 2 && selectedService && (
              <BookingFlowStep3Slot
                service={selectedService}
                doctorId={selectedDoctorId}
                doctorName={selectedDoctorName}
                workDate={workDate}
                onDateChange={handleDateChange}
                loading={loadingSlots}
                slots={slots}
                selectedSlotId={selectedSlot?.doctorScheduleId ?? null}
                onSelectSlot={handleSelectSlot}
                onBack={() => setStep(1)}
              />
            )}

            {step === 3 && selectedService && selectedSlot && (
              <BookingFlowStep4Confirm
                selectedService={selectedService}
                selectedSlot={selectedSlot}
                profiles={profiles}
                profileLocks={profileLocks}
                selectedProfileId={selectedProfileId}
                setSelectedProfileId={setSelectedProfileId}
                note={note}
                setNote={setNote}
                submitting={submitting}
                isPatient={isPatient}
                conflict={conflict}
                onPickAlternative={handlePickAlternative}
                onCreateProfile={handleCreateProfile}
                onSubmit={handleSubmit}
                onBack={() => goToStep(2)}
              />
            )}
          </div>
        </div>

        {showSummary && (
          <div className="hidden lg:block sticky top-6">
            <BookingFlowSummary
              service={selectedService}
              doctorName={step >= 2 ? selectedDoctorName : null}
              workDate={workDate}
              slot={step >= 3 ? selectedSlot : null}
              onEdit={goToStep}
              conflict={!!conflict}
            />
          </div>
        )}
      </div>
    </div>
  );
}
