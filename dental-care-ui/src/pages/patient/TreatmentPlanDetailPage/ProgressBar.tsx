// ProgressBar: progress bar tổng thể done/total buổi khám trong TreatmentPlanDetailPage

interface ProgressBarProps {
  done: number;
  total: number;
}

export default function ProgressBar({ done, total }: ProgressBarProps) {
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs text-neutral-500">
        <span>Tiến độ buổi khám</span>
        <span className="font-medium text-dental-600">{done}/{total} buổi</span>
      </div>
      <div className="w-full h-2 bg-neutral-100 rounded-full overflow-hidden">
        <div
          className="h-full bg-dental-500 rounded-full transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="text-xs text-neutral-400 text-right">{pct}% hoàn thành</p>
    </div>
  );
}
