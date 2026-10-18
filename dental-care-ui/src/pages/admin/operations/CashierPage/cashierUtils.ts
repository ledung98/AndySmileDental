// Utility dùng chung cho các component trong CashierPage

// Nhãn loại kế hoạch điều trị theo ordinal enum
export function planTypeLabel(planType: number): string {
  if (planType === 0) return "Niềng răng";
  if (planType === 1) return "Implant";
  return "Khác";
}
