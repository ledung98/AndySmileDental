// Hộp đánh giá bác sĩ sau một lần khám đã hoàn thành: chọn 1 đến 5 sao và nhận xét tuỳ chọn.
import { useId, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { Star } from "lucide-react";
import DialogA11y from "../../../components/shared/DialogA11y";
import { createPatientRating } from "../../../api/dashboardApi";
import type { PatientUnratedVisit } from "../../../types/dashboard";
import { formatDoctorName } from "../../../utils/formatUtils";
import { getErrorMessage } from "../../../utils/errorUtils";
import { dayMonth } from "./PatientTopPanels";

const SCORE_LABEL = ["", "Rất không hài lòng", "Chưa hài lòng", "Bình thường", "Hài lòng", "Rất hài lòng"];

interface Props { visit: PatientUnratedVisit; onClose: () => void; onRated: () => void }

export default function RatingModal({ visit, onClose, onRated }: Props) {
  const titleId = useId();
  const [score, setScore] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [missingScore, setMissingScore] = useState(false);

  const submit = async () => {
    if (submitting) return;
    if (score === 0) { setMissingScore(true); return; }
    setSubmitting(true);
    try {
      await createPatientRating({ bookingId: visit.bookingId, ratingScore: score, comment: comment.trim() || undefined });
      toast.success("Cảm ơn bạn đã đánh giá");
      onRated();
    } catch (err) {
      toast.error(getErrorMessage(err, "Chưa gửi được đánh giá, vui lòng thử lại."));
      setSubmitting(false);
    }
  };

  // Đưa ra body để không bị khung chuyển trang (có transform) giữ vị trí fixed
  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/40 p-4">
      <DialogA11y onClose={onClose} disableEscape={submitting} />
      <div role="dialog" aria-modal="true" aria-labelledby={titleId} className="card w-full max-w-md space-y-4 p-6">
        <div>
          <h2 id={titleId} className="text-base font-medium text-neutral-900">Đánh giá {formatDoctorName(visit.doctorName)}</h2>
          <p className="mt-1 text-[13px] text-neutral-500">{visit.serviceName} · {dayMonth(visit.workDate)} · {visit.patientName}</p>
        </div>
        <fieldset>
          <legend className="text-sm font-medium text-neutral-700">Mức độ hài lòng</legend>
          <div className="mt-2 flex items-center gap-1">
            {[1, 2, 3, 4, 5].map(value => (
              <button key={value} type="button"
                aria-label={`${value} sao, ${SCORE_LABEL[value]}`} aria-pressed={score === value}
                aria-describedby={missingScore ? `${titleId}-score-error` : undefined}
                onClick={() => { setScore(value); setMissingScore(false); }}
                className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-amber-50 focus-visible:outline-2 focus-visible:outline-dental-600">
                <Star className={`h-7 w-7 ${value <= score ? "fill-amber-400 text-amber-500" : "text-neutral-300"}`} />
              </button>
            ))}
            <span className="ml-2 text-[13px] text-neutral-600">{SCORE_LABEL[score]}</span>
          </div>
          {missingScore && <p id={`${titleId}-score-error`} role="alert" className="mt-1.5 text-[13px] text-red-600 dark:text-red-400">Chọn số sao trước khi gửi đánh giá.</p>}
        </fieldset>
        <div>
          <label htmlFor={`${titleId}-comment`} className="text-sm font-medium text-neutral-700">Nhận xét (không bắt buộc)</label>
          <textarea id={`${titleId}-comment`} className="form-input mt-1.5 min-h-24 w-full" maxLength={1000}
            value={comment} onChange={event => setComment(event.target.value)} />
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>Để sau</button>
          <button type="button" className="btn btn-primary" onClick={submit} disabled={submitting}>
            {submitting ? "Đang gửi..." : "Gửi đánh giá"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
