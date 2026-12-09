// Giao diện trang chủ: Admin chọn theme lễ hội (mặc định, Giáng sinh, Tết) cho trang công khai.
// Khách truy cập chỉ xem, không có công cụ nào để đổi theme ở phía họ.
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { getAdminLandingTheme, updateLandingTheme } from "../../../api/landingThemeApi";
import { useLandingThemeStore } from "../../../store/landingThemeStore";
import type { LandingTheme, LandingThemeName } from "../../../types/landingTheme";
import PageHeader from "../../../components/ui/PageHeader";
import { getErrorMessage } from "../../../utils/errorUtils";

const THEME_OPTIONS: { value: LandingThemeName; icon: string; title: string; desc: string }[] = [
  { value: "default", icon: "🦷", title: "Mặc định", desc: "Giao diện xanh nha khoa, không hiệu ứng." },
  { value: "christmas", icon: "🎄", title: "Giáng sinh", desc: "Tuyết tinh thể rơi, đèn dây nhấp nháy, ông già Noel cưỡi tuần lộc kéo dải chữ, hộp quà mở ra ưu đãi." },
  { value: "tet", icon: "🌸", title: "Tết Việt Nam", desc: "Hoa mai, hoa đào rơi, đèn lồng đung đưa, pháo hoa nổ bất chợt, lì xì mở ra ưu đãi." },
];

const DENSITY_MIN = 30;
const DENSITY_MAX = 160;

// Công tắc bật tắt có nhãn và mô tả, dùng cho hai tùy chọn hiệu ứng
function ToggleRow({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4 min-h-11">
      <div>
        <div className="text-sm font-medium text-ink">{label}</div>
        <div className="text-xs text-muted">{hint}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full border-0 cursor-pointer transition-colors duration-200 ${checked ? "bg-brand" : "bg-line"}`}
      >
        <span
          className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-surface-raised transition-transform duration-200 ${checked ? "translate-x-5" : ""}`}
        />
      </button>
    </div>
  );
}

export default function LandingThemePage() {
  const [saved, setSaved] = useState<LandingTheme | null>(null);
  const [form, setForm] = useState<LandingTheme | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Tải theme đang bật để điền sẵn vào form
  useEffect(() => {
    let alive = true;
    getAdminLandingTheme()
      .then((res) => {
        if (!alive) return;
        setSaved(res.data.data);
        setForm(res.data.data);
      })
      .catch((err) => { if (alive) toast.error(getErrorMessage(err, "Không thể tải giao diện trang chủ")); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  const dirty = !!form && !!saved && JSON.stringify(form) !== JSON.stringify(saved);

  // Lưu theme mới; khách thấy ở lần tải trang kế tiếp
  const handleSave = async () => {
    if (!form) return;
    setSubmitting(true);
    try {
      const res = await updateLandingTheme(form);
      setSaved(res.data.data);
      setForm(res.data.data);
      // Cập nhật store dùng chung để trang chủ và nút đặt lịch đổi ngay khi Admin quay lại, không cần tải lại trang
      useLandingThemeStore.setState({ theme: res.data.data, status: "done" });
      toast.success("Đã lưu giao diện trang chủ");
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể lưu giao diện trang chủ"));
    } finally {
      setSubmitting(false);
    }
  };

  const festive = form && form.theme !== "default";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Giao diện trang chủ"
        subtitle="Chọn theme lễ hội cho trang công khai. Khách truy cập chỉ xem, không đổi được."
        action={
          <a className="btn btn-secondary" href="/" target="_blank" rel="noreferrer">
            Xem trang chủ
          </a>
        }
      />

      {loading || !form ? (
        <div className="space-y-3" aria-busy="true">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-20 rounded-2xl bg-surface-subtle animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          <div className="card space-y-3">
            <h2 className="text-base font-semibold text-ink">Theme</h2>
            <div role="radiogroup" aria-label="Theme trang chủ" className="grid gap-3 md:grid-cols-3">
              {THEME_OPTIONS.map((o) => {
                const active = form.theme === o.value;
                return (
                  <button
                    key={o.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setForm({ ...form, theme: o.value })}
                    className={`flex items-start gap-3 rounded-2xl border p-4 text-left cursor-pointer transition-colors duration-150 ${
                      active ? "border-brand bg-brand-soft" : "border-line bg-surface-raised hover:border-brand/40"
                    }`}
                  >
                    <span className="text-2xl leading-none" aria-hidden="true">{o.icon}</span>
                    <span>
                      <span className="block text-sm font-semibold text-ink">{o.title}</span>
                      <span className="block text-sm text-muted">{o.desc}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className={`card space-y-4 ${festive ? "" : "opacity-60"}`}>
            <h2 className="text-base font-semibold text-ink">Hiệu ứng</h2>
            {!festive && <p className="text-sm text-muted">Chọn Giáng sinh hoặc Tết để chỉnh các tùy chọn bên dưới.</p>}
            <ToggleRow
              label="Hiệu ứng rơi"
              hint="Tuyết, hoa mai, hoa đào rơi trên toàn trang."
              checked={form.fall}
              onChange={(v) => setForm({ ...form, fall: v })}
            />
            <ToggleRow
              label="Trang trí"
              hint="Đèn dây, Santa, hộp quà, đèn lồng, lì xì, cành hoa, pháo hoa và nút đặt lịch đổi hình theo theme."
              checked={form.deco}
              onChange={(v) => setForm({ ...form, deco: v })}
            />
            <div className="flex items-center justify-between gap-4 min-h-11">
              <label htmlFor="landing-density" className="text-sm font-medium text-ink">
                Mật độ hạt rơi
                <span className="block text-xs font-normal text-muted">Số hạt nhiều hay ít so với mức chuẩn 100%.</span>
              </label>
              <div className="flex items-center gap-3">
                <input
                  id="landing-density"
                  type="range"
                  min={DENSITY_MIN}
                  max={DENSITY_MAX}
                  step={10}
                  value={form.density}
                  disabled={!form.fall}
                  onChange={(e) => setForm({ ...form, density: Number(e.target.value) })}
                  className="w-40 accent-brand"
                />
                <span className="w-12 text-right text-sm tabular-nums text-ink">{form.density}%</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button type="button" className="btn btn-primary" onClick={handleSave} disabled={submitting || !dirty}>
              {submitting ? "Đang lưu..." : "Lưu giao diện"}
            </button>
            {!dirty && <span className="text-sm text-muted">Chưa có thay đổi nào.</span>}
          </div>
        </>
      )}
    </div>
  );
}
