export const POLLING_INTERVAL_MS = 30_000;

export const formatCurrency = (value: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(value);

export const formatDay = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString("vi-VN", { weekday: "short", day: "2-digit", month: "2-digit" });

export const formatTime = (time: string) => time.slice(0, 5);

export const formatWaitTime = (value: string) => {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60_000));
  if (minutes < 60) return `${minutes} phút`;
  const hours = Math.floor(minutes / 60);
  return minutes % 60 ? `${hours} giờ ${minutes % 60} phút` : `${hours} giờ`;
};

export const chartTooltipStyle = {
  border: "1px solid var(--color-neutral-200)", borderRadius: 12,
  backgroundColor: "var(--color-surface-raised)", fontSize: 12,
};
