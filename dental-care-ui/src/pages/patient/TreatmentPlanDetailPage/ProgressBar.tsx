// ProgressBar: progress bar tổng thể done/total buổi khám trong TreatmentPlanDetailPage

interface ProgressBarProps {
  done: number;
  total: number;
}

export default function ProgressBar({ done, total }: ProgressBarProps) {
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs text-muted">
        <span>Tiến độ buổi khám</span>
        <span className="font-medium text-brand">{done}/{total} buổi</span>
      </div>
      <div className="w-full h-2 bg-surface-subtle rounded-full overflow-hidden">
        <div
          className="h-full bg-brand rounded-full transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="text-xs text-muted text-right">{pct}% hoàn thành</p>
    </div>
  );
}
