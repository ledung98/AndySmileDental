import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import type { MedicalRecordResponse } from "../../../../api/medicalRecordApi";
import {
  deleteDoctorPrescription, getDoctorPrescription, getPrescriptionMedicineNames,
  getRecentPrescriptions, saveDoctorPrescription,
  type PrescriptionItemRequest, type PrescriptionItemResponse,
  type PrescriptionResponse, type RecentPrescriptionResponse,
} from "../../../../api/prescriptionApi";
import ConfirmModal from "../../../../components/shared/ConfirmModal";
import { runAfterEffect } from "../../../../hooks/useAutoLoad";
import { getErrorMessage } from "../../../../utils/errorUtils";

// autoQty: ô số lượng đang do hệ thống tự tính, bác sĩ gõ tay thì thôi tự tính
type DraftItem = PrescriptionItemRequest & { key: number; autoQty?: boolean };
type FieldErrors = Record<string, string>;
const sessions = ["morning", "noon", "afternoon", "evening"] as const;
const sessionLabels = ["Sáng", "Trưa", "Chiều", "Tối"];

// Tính số lượng = liều mỗi lần x số buổi x số ngày; liều phải bắt đầu bằng số, ví dụ "1 viên", "1/2 viên", "0,5 viên"
function autoQuantity(item: DraftItem): string {
  const match = item.dosage.trim().match(/^(\d+(?:[.,]\d+)?)(?:\s*\/\s*(\d+))?\s*(.*)$/);
  const count = sessions.filter((session) => item[session]).length;
  if (!match || !count || !item.days) return "";
  const dose = Number(match[1].replace(",", ".")) / (match[2] ? Number(match[2]) : 1);
  const total = Math.round(dose * count * item.days * 100) / 100;
  if (!Number.isFinite(total) || total <= 0) return "";
  const text = `${total.toLocaleString("vi-VN")} ${match[3].trim()}`.trim();
  return text.length <= 50 ? text : "";
}

// Khởi tạo một dòng độc lập để xóa hoặc đổi thứ tự không làm lệch lỗi nhập liệu.
function emptyItem(key: number): DraftItem {
  return { key, medicineName: "", dosage: "", morning: false, noon: false,
    afternoon: false, evening: false, days: null, quantity: "", note: "" };
}

// Kiểm tra tại ô theo cùng giới hạn của Backend trước khi gửi cả đơn.
function validate(items: DraftItem[], advice: string, diagnosis: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!diagnosis) errors.diagnosis = "Cần điền chẩn đoán ở phiếu khám trước khi kê đơn";
  if (items.length < 1 || items.length > 30) errors.items = "Đơn thuốc cần có từ 1 đến 30 dòng thuốc";
  if (advice.length > 2000) errors.advice = "Lời dặn tối đa 2000 ký tự";
  for (const item of items) {
    const prefix = `${item.key}.`;
    if (!item.medicineName.trim() || item.medicineName.trim().length > 255)
      errors[`${prefix}medicineName`] = "Tên thuốc không hợp lệ hoặc quá 255 ký tự";
    if (!item.dosage.trim() || item.dosage.trim().length > 100)
      errors[`${prefix}dosage`] = "Liều mỗi lần không hợp lệ hoặc quá 100 ký tự";
    if (!sessions.some((session) => item[session]))
      errors[`${prefix}sessions`] = "Mỗi thuốc cần chọn ít nhất một buổi uống";
    if (item.days !== null && (!Number.isInteger(item.days) || item.days < 1 || item.days > 365))
      errors[`${prefix}days`] = "Số ngày dùng thuốc phải từ 1 đến 365";
    if (item.quantity.length > 50) errors[`${prefix}quantity`] = "Số lượng thuốc tối đa 50 ký tự";
    if (item.note.length > 255) errors[`${prefix}note`] = "Ghi chú thuốc tối đa 255 ký tự";
  }
  return errors;
}

// Ghép message BE với đúng nhóm ô để bác sĩ sửa ngay tại dòng thuốc.
function backendField(message: string, items: DraftItem[]): string {
  if (message.includes("chẩn đoán")) return "diagnosis";
  if (message.includes("Lời dặn")) return "advice";
  const row = items[0];
  if (!row) return "items";
  if (message.includes("Tên thuốc")) return `${row.key}.medicineName`;
  if (message.includes("Liều")) return `${row.key}.dosage`;
  if (message.includes("buổi uống")) return `${row.key}.sessions`;
  if (message.includes("Số ngày")) return `${row.key}.days`;
  if (message.includes("Số lượng")) return `${row.key}.quantity`;
  if (message.includes("Ghi chú")) return `${row.key}.note`;
  return "items";
}

// Đơn kê nằm sau phiếu khám, dùng token updatedAt của bản đang hiển thị cho cả lưu và xóa.
export function PrescriptionSection({ bookingId, bookingStatus, medicalRecord }: {
  bookingId: string;
  bookingStatus: number;
  medicalRecord: MedicalRecordResponse | null;
}) {
  const listId = useId();
  const nextKey = useRef(0);
  const loadVersion = useRef(0);
  const [prescription, setPrescription] = useState<PrescriptionResponse | null>(null);
  const [items, setItems] = useState<DraftItem[]>([]);
  const [advice, setAdvice] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [conflict, setConflict] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showRecent, setShowRecent] = useState(false);
  const [recent, setRecent] = useState<RecentPrescriptionResponse[] | null>(null);
  const [recentError, setRecentError] = useState("");
  const [recentLoading, setRecentLoading] = useState(false);
  const [activeKey, setActiveKey] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const editable = bookingStatus === 3 || bookingStatus === 7;
  const diagnosis = medicalRecord?.finalDiagnosis?.trim() || medicalRecord?.initialDiagnosis?.trim() || "";

  const fromResponse = useCallback((rows: PrescriptionItemResponse[]) => rows.map((row) => ({
    key: ++nextKey.current, medicineName: row.medicineName, dosage: row.dosage,
    morning: row.morning, noon: row.noon, afternoon: row.afternoon, evening: row.evening,
    days: row.days, quantity: row.quantity ?? "", note: row.note ?? "",
  })), []);

  // Chỉ tải lại khi mở ca hoặc bác sĩ chọn tải lại, tránh ghi đè bản nháp khi trang refresh.
  const loadPrescription = useCallback(async () => {
    const version = ++loadVersion.current;
    setLoading(true);
    setLoadError("");
    try {
      const response = await getDoctorPrescription(bookingId);
      if (version !== loadVersion.current) return;
      const current = response.data.data;
      setPrescription(current);
      setItems(fromResponse(current?.items ?? []));
      setAdvice(current?.advice ?? "");
      setErrors({});
      setConflict("");
    } catch (error) {
      if (version === loadVersion.current) setLoadError(getErrorMessage(error, "Không tải được đơn thuốc"));
    } finally {
      if (version === loadVersion.current) setLoading(false);
    }
  }, [bookingId, fromResponse]);

  useEffect(() => {
    const versionRef = loadVersion;
    const stop = runAfterEffect(() => { void loadPrescription(); });
    return () => { stop(); versionRef.current++; };
  }, [loadPrescription]);

  // Chỉ hỏi gợi ý khi bác sĩ dừng gõ 300 ms; bỏ response cũ khi chuyển ô.
  useEffect(() => {
    if (!editable || activeKey === null || !query.trim()) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const response = await getPrescriptionMedicineNames(query.trim());
        if (!cancelled) setSuggestions(response.data.data);
      } catch {
        if (!cancelled) setSuggestions([]);
      }
    }, 300);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [activeKey, editable, query]);

  const fieldError = (field: string) => errors[field] && (
    <p className="mt-1 text-xs text-red-700" role="alert">{errors[field]}</p>
  );
  const changeItem = <K extends keyof PrescriptionItemRequest>(key: number, field: K, value: PrescriptionItemRequest[K]) => {
    setItems((current) => current.map((item) => {
      if (item.key !== key) return item;
      if (field === "quantity") return { ...item, quantity: value as string, autoQty: false };
      const next = { ...item, [field]: value };
      // Chỉ tự điền khi ô số lượng đang trống hoặc vẫn là số tự tính trước đó
      return next.autoQty || !next.quantity.trim() ? { ...next, quantity: autoQuantity(next), autoQty: true } : next;
    }));
    setErrors((current) => {
      const next = { ...current };
      delete next[`${key}.${field}`];
      if (sessions.some((session) => session === field)) delete next[`${key}.sessions`];
      return next;
    });
  };

  const openRecent = async () => {
    if (showRecent) { setShowRecent(false); return; }
    setShowRecent(true);
    if (recent !== null) return;
    setRecentLoading(true);
    setRecentError("");
    try {
      const response = await getRecentPrescriptions();
      setRecent(response.data.data);
    } catch (error) {
      setRecentError(getErrorMessage(error, "Không tải được đơn thuốc gần đây"));
    } finally {
      setRecentLoading(false);
    }
  };

  const copyRecent = (source: RecentPrescriptionResponse) => {
    setItems(fromResponse(source.items));
    setAdvice(source.advice ?? "");
    setErrors({});
    setShowRecent(false);
    toast.success("Đã chép thuốc và lời dặn vào form. Hãy kiểm tra trước khi lưu.");
  };

  const save = async () => {
    if (!editable || submitting || loading || conflict) return;
    const fieldErrors = validate(items, advice, diagnosis);
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length) return;
    setSubmitting(true);
    try {
      const response = await saveDoctorPrescription(bookingId, {
        updatedAt: prescription?.updatedAt ?? null,
        advice: advice.trim(),
        items: items.map(({ key: _key, autoQty: _autoQty, ...item }) => item),
      });
      const saved = response.data.data;
      setPrescription(saved);
      setItems(fromResponse(saved.items));
      setAdvice(saved.advice ?? "");
      setErrors({});
      toast.success(response.data.message);
    } catch (error) {
      const status = (error as { response?: { status?: number } }).response?.status;
      const message = getErrorMessage(error, "Không lưu được đơn thuốc");
      if (status === 409) setConflict(message);
      else if (status === 400) setErrors({ [backendField(message, items)]: message });
      else setErrors({ general: message });
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async () => {
    if (!editable || !prescription || submitting || conflict) return;
    setSubmitting(true);
    try {
      const response = await deleteDoctorPrescription(bookingId, prescription.updatedAt);
      setPrescription(null);
      setItems([]);
      setAdvice("");
      setErrors({});
      setConfirmDelete(false);
      toast.success(response.data.message);
    } catch (error) {
      const status = (error as { response?: { status?: number } }).response?.status;
      const message = getErrorMessage(error, "Không bỏ được đơn thuốc");
      if (status === 409) setConflict(message);
      else setErrors({ general: message });
      setConfirmDelete(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="card space-y-4" aria-labelledby="prescription-title">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-100 pb-3">
        <div>
          <h2 id="prescription-title" className="text-base font-medium text-neutral-800">Kê đơn thuốc</h2>
          <p className="mt-1 text-xs text-neutral-500">Tùy chọn, không ảnh hưởng việc hoàn thành ca khám.</p>
        </div>
        {editable && !loading && !loadError && (
          <button type="button" className="btn btn-secondary" aria-expanded={showRecent}
            disabled={submitting || !!conflict} onClick={() => void openRecent()}>
            Chép từ đơn cũ
          </button>
        )}
      </div>

      {loading ? <p className="text-sm text-neutral-500" role="status">Đang tải đơn thuốc...</p> : loadError ? (
        <div className="space-y-2" role="alert">
          <p className="text-sm text-red-700">{loadError}</p>
          <button type="button" className="btn btn-secondary" onClick={() => void loadPrescription()}>Tải lại đơn</button>
        </div>
      ) : (
        <>
          {!editable && <p className="text-sm text-neutral-500">Ca khám đã kết thúc, đơn thuốc chỉ được xem.</p>}
          <div>
            <p className="text-sm text-neutral-800">
              <span className="text-neutral-500">Chẩn đoán từ phiếu khám: </span>
              {diagnosis || "Chưa có. Hãy lưu phiếu khám trước khi kê đơn."}
            </p>
            {fieldError("diagnosis")}
          </div>

          {editable && showRecent && <div className="rounded-xl border border-neutral-200 bg-surface-subtle p-3 space-y-2">
            {recentLoading ? <p className="text-sm text-neutral-500">Đang tải đơn cũ...</p>
              : recentError ? <p className="text-sm text-red-700" role="alert">{recentError}</p>
                : recent?.length === 0 ? <p className="text-sm text-neutral-600">Bạn chưa kê đơn nào trước đây</p>
                  : recent?.map((source, index) => <button key={`${source.prescribedAt}-${index}`} type="button"
                    className="block w-full rounded-xl border border-neutral-200 bg-surface-raised p-3 text-left hover:border-dental-500"
                    onClick={() => copyRecent(source)}>
                    <span className="block text-sm font-medium text-neutral-800">
                      {new Date(source.prescribedAt).toLocaleDateString("vi-VN")} · {source.serviceName}
                    </span>
                    <span className="block text-xs text-neutral-600">Chẩn đoán: {source.diagnosis}</span>
                    <span className="block text-xs text-neutral-600">
                      Thuốc: {source.items.map((row) => row.medicineName).join(", ")}
                    </span>
                  </button>)}
          </div>}

          {conflict && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 space-y-2" role="alert">
              <p className="text-sm text-red-700">{conflict}</p>
              <button type="button" className="btn btn-secondary" onClick={() => void loadPrescription()}>
                Tải lại đơn
              </button>
            </div>
          )}

          <div>
            <h3 className="form-label">Danh sách thuốc</h3>
            {items.length === 0 ? <p className="text-sm text-neutral-500">Chưa có thuốc trong đơn.</p> : (
              // Mỗi thuốc một thẻ hai hàng, vừa khung màn hình nên không cần kéo ngang
              <ol className="space-y-3">{items.map((item, index) => {
                const locked = !editable || submitting || !!conflict;
                return (
                  <li key={item.key} className="rounded-xl border border-neutral-200 p-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                      <div className="sm:col-span-7">
                        <label className="form-label" htmlFor={`medicine-${item.key}`}>
                          {index + 1}. Tên thuốc <span className="text-red-500">*</span>
                        </label>
                        <input id={`medicine-${item.key}`} className="form-input" value={item.medicineName}
                          placeholder="Ví dụ: Paracetamol 500 mg"
                          list={activeKey === item.key ? listId : undefined} disabled={locked}
                          aria-invalid={!!errors[`${item.key}.medicineName`] || undefined}
                          onFocus={() => { setActiveKey(item.key); setQuery(item.medicineName); setSuggestions([]); }}
                          onChange={(event) => { changeItem(item.key, "medicineName", event.target.value);
                            setActiveKey(item.key); setQuery(event.target.value); setSuggestions([]); }} />
                        {fieldError(`${item.key}.medicineName`)}
                      </div>
                      <div className={editable ? "sm:col-span-3" : "sm:col-span-5"}>
                        <label className="form-label" htmlFor={`dosage-${item.key}`}>
                          Liều mỗi lần <span className="text-red-500">*</span>
                        </label>
                        <input id={`dosage-${item.key}`} className="form-input" value={item.dosage}
                          placeholder="Ví dụ: 1 viên" disabled={locked}
                          aria-invalid={!!errors[`${item.key}.dosage`] || undefined}
                          onChange={(event) => changeItem(item.key, "dosage", event.target.value)} />
                        {fieldError(`${item.key}.dosage`)}
                      </div>
                      {editable && (
                        <div className="flex items-end sm:col-span-2">
                          <button type="button" className="btn btn-danger-soft w-full" disabled={submitting || !!conflict}
                            aria-label={`Xóa thuốc thứ ${index + 1}`}
                            onClick={() => { setItems((current) => current.filter((row) => row.key !== item.key)); setErrors({}); }}>
                            Xóa
                          </button>
                        </div>
                      )}

                      <fieldset className="sm:col-span-5">
                        <legend className="form-label">Buổi uống <span className="text-red-500">*</span></legend>
                        <div className="flex flex-wrap gap-2">
                          {sessions.map((session, sessionIndex) => (
                            <label key={session}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-neutral-200 px-3 py-1.5 text-sm text-neutral-700 has-checked:border-dental-500 has-checked:bg-dental-50 has-checked:text-dental-800 has-disabled:cursor-default">
                              <input type="checkbox" className="accent-dental-600" checked={item[session]} disabled={locked}
                                onChange={(event) => changeItem(item.key, session, event.target.checked)} />
                              {sessionLabels[sessionIndex]}
                            </label>
                          ))}
                        </div>
                        {fieldError(`${item.key}.sessions`)}
                      </fieldset>
                      <div className="sm:col-span-2">
                        <label className="form-label" htmlFor={`days-${item.key}`}>Số ngày</label>
                        <input id={`days-${item.key}`} className="form-input" type="number" min={1} max={365} step={1}
                          value={item.days ?? ""} disabled={locked}
                          aria-invalid={!!errors[`${item.key}.days`] || undefined}
                          onChange={(event) => changeItem(item.key, "days", event.target.value === "" ? null : Number(event.target.value))} />
                        {fieldError(`${item.key}.days`)}
                      </div>
                      <div className="sm:col-span-2">
                        <label className="form-label" htmlFor={`quantity-${item.key}`}>
                          Số lượng {item.autoQty && item.quantity && <span className="font-normal text-neutral-500">(tự tính)</span>}
                        </label>
                        <input id={`quantity-${item.key}`} className="form-input" value={item.quantity}
                          placeholder="Tự tính" disabled={locked}
                          aria-invalid={!!errors[`${item.key}.quantity`] || undefined}
                          onChange={(event) => changeItem(item.key, "quantity", event.target.value)} />
                        {fieldError(`${item.key}.quantity`)}
                      </div>
                      <div className="sm:col-span-3">
                        <label className="form-label" htmlFor={`note-${item.key}`}>Ghi chú</label>
                        <input id={`note-${item.key}`} className="form-input" value={item.note}
                          placeholder="Sau ăn" disabled={locked}
                          aria-invalid={!!errors[`${item.key}.note`] || undefined}
                          onChange={(event) => changeItem(item.key, "note", event.target.value)} />
                        {fieldError(`${item.key}.note`)}
                      </div>
                    </div>
                  </li>
                );
              })}</ol>
            )}
            <datalist id={listId}>{suggestions.map((name) => <option key={name} value={name} />)}</datalist>
            {fieldError("items")}
            {editable && <button type="button" className="btn btn-success-soft mt-3"
              disabled={items.length >= 30 || submitting || !!conflict}
              onClick={() => {
                const key = ++nextKey.current;
                setItems((current) => [...current, emptyItem(key)]);
                setErrors((current) => ({ ...current, items: "" }));
                // Đưa con trỏ vào ô tên thuốc mới để gõ ngay, không phải tìm và bấm lại
                window.setTimeout(() => document.getElementById(`medicine-${key}`)?.focus(), 0);
              }}>
              Thêm thuốc
            </button>}
          </div>

          <div>
            <label className="form-label" htmlFor="prescription-advice">Lời dặn</label>
            <textarea id="prescription-advice" className="form-input min-h-16" rows={2} value={advice}
              placeholder="Ví dụ: Ăn mềm 3 ngày, không súc miệng mạnh trong 24 giờ đầu"
              disabled={!editable || submitting || !!conflict} aria-invalid={!!errors.advice || undefined}
              onChange={(event) => { setAdvice(event.target.value); setErrors((current) => ({ ...current, advice: "" })); }} />
            {fieldError("advice")}
          </div>

          {editable && <>
            {fieldError("general")}
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-primary" disabled={submitting || !!conflict}
                onClick={() => void save()}>{submitting ? "Đang xử lý..." : "Lưu đơn thuốc"}</button>
              <button type="button" className="btn btn-danger-soft" disabled={submitting || !!conflict}
                onClick={() => {
                  if (prescription) setConfirmDelete(true);
                  else { setItems([]); setAdvice(""); setErrors({}); toast.success("Đã bỏ bản nháp đơn thuốc."); }
                }}>Không kê đơn</button>
            </div>
          </>}
        </>
      )}
      {confirmDelete && createPortal(<ConfirmModal title="Không kê đơn"
        message="Đơn thuốc đã lưu sẽ bị xóa. Bạn có chắc muốn tiếp tục?"
        confirmLabel="Xóa đơn thuốc" confirmVariant="danger" submitting={submitting}
        onConfirm={() => void remove()} onCancel={() => setConfirmDelete(false)} />, document.body)}
    </section>
  );
}
