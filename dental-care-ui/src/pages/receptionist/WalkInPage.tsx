import { useRef, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, ChevronRight } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import {
  searchWalkInPatients,
  createWalkInPatient,
  getWalkInAvailableSlots,
  createWalkInBooking,
  type WalkInPatientSearchResult,
  type WalkInAvailableSlotResponse,
  type WalkInPatientRequest,
} from "../../api/receptionistApi";
import { getErrorMessage } from "../../utils/errorUtils";
import { todayIso } from "./walk-in/walkInHelpers";
import Step1FindPatient from "./walk-in/Step1FindPatient";
import Step2SelectSlot from "./walk-in/Step2SelectSlot";
import Step3Confirm, { type BookingResult } from "./walk-in/Step3Confirm";
import { createIdempotencyKey } from "../../utils/idempotency";

export default function WalkInPage() {
  // Bước hiện tại: 1=Tìm bệnh nhân, 2=Chọn slot, 3=Xác nhận
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Bước 1
  const [searchKeyword, setSearchKeyword] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<WalkInPatientSearchResult[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<WalkInPatientSearchResult | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newPatient, setNewPatient] = useState<WalkInPatientRequest>({
    fullName: "",
    phoneNumber: "",
    gender: 0,
    dateOfBirth: "",
    allergyNote: "",
  });
  const [creating, setCreating] = useState(false);

  // Bước 2
  const [slotDate, setSlotDate] = useState(todayIso());
  const [slots, setSlots] = useState<WalkInAvailableSlotResponse[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<WalkInAvailableSlotResponse | null>(null);
  const [bookingNote, setBookingNote] = useState("");
  // Thời điểm tải slot gần nhất giúp lễ tân biết dữ liệu có thể thay đổi trong lúc chọn.
  const [slotsLastUpdated, setSlotsLastUpdated] = useState<Date | null>(null);

  // Bước 3
  const [submitting, setSubmitting] = useState(false);
  const [bookingResult, setBookingResult] = useState<BookingResult | null>(null);
  const bookingRequest = useRef<{ signature: string; key: string } | null>(null);

  // Tìm kiếm bệnh nhân
  const handleSearch = async () => {
    if (!searchKeyword.trim()) {
      toast.warning("Nhập tên, SĐT hoặc mã bệnh nhân để tìm kiếm");
      return;
    }
    setSearching(true);
    setSearchResults([]);
    setSelectedPatient(null);
    try {
      const res = await searchWalkInPatients(searchKeyword.trim());
      const results = res.data.data;
      setSearchResults(results);
      if (results.length === 0) {
        toast.warning("Không tìm thấy bệnh nhân. Bạn có thể tạo mới bên dưới.");
      }
    } catch (err) {
      toast.error(getErrorMessage(err, "Tìm kiếm thất bại"));
    } finally {
      setSearching(false);
    }
  };

  // Tạo bệnh nhân mới
  const handleCreatePatient = async () => {
    if (!newPatient.fullName.trim()) {
      toast.error("Họ tên bệnh nhân không được để trống");
      return;
    }
    if (!newPatient.dateOfBirth) {
      toast.error("Ngày sinh không được để trống");
      return;
    }
    setCreating(true);
    try {
      const res = await createWalkInPatient(newPatient);
      const created = res.data.data;
      toast.success("Tạo bệnh nhân mới thành công");
      setSelectedPatient(created);
      setShowCreateForm(false);
      setSearchResults([created]);
    } catch (err) {
      toast.error(getErrorMessage(err, "Tạo bệnh nhân thất bại"));
    } finally {
      setCreating(false);
    }
  };

  // Tải danh sách slot theo ngày
  const fetchSlots = async (date: string) => {
    setLoadingSlots(true);
    setSlots([]);
    setSelectedSlot(null);
    try {
      const res = await getWalkInAvailableSlots({ workDate: date });
      setSlots(res.data.data);
      setSlotsLastUpdated(new Date());
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể tải danh sách slot"));
    } finally {
      setLoadingSlots(false);
    }
  };

  // Chuyển sang bước 2
  const goToStep2 = async () => {
    if (!selectedPatient) {
      toast.error("Vui lòng chọn bệnh nhân trước");
      return;
    }
    setStep(2);
    await fetchSlots(slotDate);
  };

  // Đổi ngày slot
  const handleSlotDateChange = (date: string) => {
    setSlotDate(date);
    fetchSlots(date);
  };

  // Chuyển sang bước 3
  const goToStep3 = () => {
    if (!selectedSlot) {
      toast.error("Vui lòng chọn slot khám");
      return;
    }
    setStep(3);
  };

  // Xác nhận tạo booking
  const handleConfirmBooking = async () => {
    if (!selectedPatient || !selectedSlot) return;
    const normalizedNote = bookingNote.trim();
    const signature = `${selectedPatient.patientProfileId}|${selectedSlot.doctorScheduleId}|${normalizedNote}`;
    if (bookingRequest.current?.signature !== signature) {
      bookingRequest.current = { signature, key: createIdempotencyKey() };
    }
    setSubmitting(true);
    try {
      const res = await createWalkInBooking({
        patientProfileId: selectedPatient.patientProfileId,
        doctorScheduleId: selectedSlot.doctorScheduleId,
        note: normalizedNote || undefined,
      }, bookingRequest.current.key);
      const data = res.data.data;
      setBookingResult({
        bookingCode: data.bookingCode,
        patientName: data.patientName,
        doctorName: data.doctorName,
        workDate: data.workDate,
        startTime: data.startTime,
      });
      bookingRequest.current = null;
      toast.success("Tiếp nhận thành công!");
    } catch (err) {
      toast.error(getErrorMessage(err, "Tạo booking thất bại"));
    } finally {
      setSubmitting(false);
    }
  };

  // Reset toàn bộ để tiếp nhận bệnh nhân tiếp theo
  const handleReset = () => {
    setStep(1);
    setSearchKeyword("");
    setSearchResults([]);
    setSelectedPatient(null);
    setShowCreateForm(false);
    setNewPatient({ fullName: "", phoneNumber: "", gender: 0, dateOfBirth: "", allergyNote: "" });
    setSlots([]);
    setSelectedSlot(null);
    setBookingNote("");
    setBookingResult(null);
    bookingRequest.current = null;
  };

  const STEPS = [
    { num: 1, label: "Xác định bệnh nhân" },
    { num: 2, label: "Chọn giờ khám" },
    { num: 3, label: "Xác nhận" },
  ];

  return (
    <div className="space-y-5 animate-fadeIn max-w-4xl">
      <PageHeader
        breadcrumb={[{ label: "Lễ tân" }, { label: "Khách vãng lai" }]}
        title="Tiếp nhận khách không đặt lịch trước"
        subtitle="Tiếp nhận bệnh nhân đến trực tiếp, không qua đặt lịch trước"
      />

      {/* Thanh bước */}
      <div className="flex items-center gap-2 text-sm">
        {STEPS.map((s, idx) => (
          <div key={s.num} className="flex items-center gap-2">
            <div
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                step === s.num
                  ? "bg-dental-600 text-white"
                  : step > s.num
                  ? "bg-dental-100 text-dental-700"
                  : "bg-neutral-100 text-neutral-400"
              }`}
            >
              {step > s.num ? <CheckCircle2 size={12} /> : <span>{s.num}</span>}
              {s.label}
            </div>
            {idx < STEPS.length - 1 && (
              <ChevronRight size={14} className="text-neutral-300" />
            )}
          </div>
        ))}
      </div>

      {/* Nội dung từng bước */}
      {step === 1 && (
        <Step1FindPatient
          searchKeyword={searchKeyword}
          onSearchKeywordChange={setSearchKeyword}
          onSearch={handleSearch}
          searching={searching}
          searchResults={searchResults}
          selectedPatient={selectedPatient}
          onSelectPatient={setSelectedPatient}
          showCreateForm={showCreateForm}
          onToggleCreateForm={() => setShowCreateForm((v) => !v)}
          newPatient={newPatient}
          onNewPatientChange={setNewPatient}
          creating={creating}
          onCreatePatient={handleCreatePatient}
          onNext={goToStep2}
        />
      )}

      {step === 2 && (
        <Step2SelectSlot
          selectedPatient={selectedPatient}
          onChangePatient={() => setStep(1)}
          slotDate={slotDate}
          onSlotDateChange={handleSlotDateChange}
          onReloadSlots={() => fetchSlots(slotDate)}
          loadingSlots={loadingSlots}
          lastUpdatedAt={slotsLastUpdated}
          slots={slots}
          selectedSlot={selectedSlot}
          onSelectSlot={setSelectedSlot}
          bookingNote={bookingNote}
          onBookingNoteChange={setBookingNote}
          onBack={() => setStep(1)}
          onNext={goToStep3}
        />
      )}

      {step === 3 && (
        <Step3Confirm
          selectedPatient={selectedPatient}
          selectedSlot={selectedSlot}
          bookingNote={bookingNote}
          submitting={submitting}
          bookingResult={bookingResult}
          onConfirm={handleConfirmBooking}
          onBack={() => setStep(2)}
          onReset={handleReset}
        />
      )}
    </div>
  );
}
