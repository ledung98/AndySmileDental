// Bảng giá dạng thực đơn: tên dịch vụ nối với giá bằng hàng chấm, chia nhóm theo loại dịch vụ
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { DentalServiceItem } from "../../../../api/bookingPublicApi";
import { PRICE_GROUP_LABELS } from "../constants";

const vnd = (n: number) => `${new Intl.NumberFormat("vi-VN").format(n)}đ`;

interface PriceMenuProps {
  services: DentalServiceItem[];
  loading: boolean;
}

export default function PriceMenu({ services, loading }: PriceMenuProps) {
  const groups = useMemo(() => {
    const map = new Map<number, DentalServiceItem[]>();
    services.forEach((s) => map.set(s.serviceType, [...(map.get(s.serviceType) ?? []), s]));
    return [...map.entries()]
      .sort(([a], [b]) => a - b)
      .map(([type, items]) => ({
        type,
        label: PRICE_GROUP_LABELS[type] ?? `Nhóm ${type}`,
        items: [...items].sort((a, b) => a.price - b.price),
      }));
  }, [services]);
  const [active, setActive] = useState(0);
  const group = groups[Math.min(active, groups.length - 1)];

  return (
    <section className="block" id="bang-gia" style={{ background: "var(--raised)" }} aria-labelledby="bang-gia-title">
      <div className="wrap">
        <div className="shead">
          <div>
            <h2 id="bang-gia-title">Bảng giá, rõ như thực đơn</h2>
            <p>Giá tham khảo cho từng dịch vụ. Bác sĩ báo giá chính xác sau khi khám, trước khi bắt đầu điều trị.</p>
          </div>
          <Link className="link" to="/booking">
            Đặt lịch tư vấn <i className="ph-bold ph-arrow-right" aria-hidden />
          </Link>
        </div>
        {loading ? (
          <p className="price-note">Đang tải bảng giá…</p>
        ) : groups.length === 0 ? (
          <p className="price-note">Chưa tải được bảng giá. Tải lại trang hoặc gọi phòng khám để được báo giá.</p>
        ) : (
          <>
            <div className="chips" role="group" aria-label="Nhóm dịch vụ">
              {groups.map((g, i) => (
                <button key={g.type} type="button" className="chip" aria-pressed={g === group} onClick={() => setActive(i)}>
                  {g.label}
                </button>
              ))}
            </div>
            <ul className="menuboard">
              {group.items.map((s) => (
                <li key={s.serviceId}>
                  <Link className="mrow" to="/booking">
                    <div className="mline">
                      <span className="nm">{s.serviceName}</span>
                      <span className="lead-dots" aria-hidden />
                      <span className="pr">
                        {s.price > 0 ? (
                          <>
                            <small>từ</small>
                            {vnd(s.price)}
                          </>
                        ) : (
                          "Miễn phí"
                        )}
                      </span>
                    </div>
                    <div className="mmeta">
                      <span>Khoảng {s.durationMinutes} phút</span>
                      <span className="bk">
                        Đặt lịch <i className="ph-bold ph-arrow-right" aria-hidden />
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="price-note">Thời gian là thời lượng dự kiến của một lần làm thủ thuật.</p>
          </>
        )}
      </div>
    </section>
  );
}
