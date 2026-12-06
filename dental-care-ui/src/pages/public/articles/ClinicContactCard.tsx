// Khối thông tin liên hệ phòng khám ở trang Giới thiệu; dòng nào chưa khai báo thì ẩn
import type { ClinicInfo } from "../../../types/clinic";

export default function ClinicContactCard({ info }: { info: ClinicInfo }) {
  const hasAny = info.address || info.phone || info.email || info.workingHours.length > 0;
  if (!hasAny) return null;
  return (
    <section aria-labelledby="clinic-contact-title" className="card space-y-4">
      <h2 id="clinic-contact-title" className="text-[20px] font-semibold text-ink">Thông tin liên hệ</h2>
      <dl className="space-y-4 text-[14px]">
        {info.address && (
          <div className="flex gap-3">
            <i className="ph ph-map-pin mt-0.5 text-[20px] text-brand" aria-hidden />
            <div>
              <dt className="text-muted">Địa chỉ</dt>
              <dd className="text-ink">{info.address}</dd>
              {info.mapUrl && (
                <dd>
                  <a href={info.mapUrl} target="_blank" rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center font-medium text-brand hover:underline">
                    Xem đường đi trên Google Maps
                  </a>
                </dd>
              )}
            </div>
          </div>
        )}
        {info.phone && (
          <div className="flex gap-3">
            <i className="ph ph-phone mt-0.5 text-[20px] text-brand" aria-hidden />
            <div>
              <dt className="text-muted">Hotline</dt>
              <dd><a href={`tel:${info.phone.replace(/[^\d+]/g, "")}`} className="font-medium text-ink hover:text-brand">{info.phone}</a></dd>
            </div>
          </div>
        )}
        {info.email && (
          <div className="flex gap-3">
            <i className="ph ph-envelope-simple mt-0.5 text-[20px] text-brand" aria-hidden />
            <div className="min-w-0">
              <dt className="text-muted">Email</dt>
              <dd><a href={`mailto:${info.email}`} className="break-all font-medium text-ink hover:text-brand">{info.email}</a></dd>
            </div>
          </div>
        )}
        {info.workingHours.length > 0 && (
          <div className="flex gap-3">
            <i className="ph ph-clock mt-0.5 text-[20px] text-brand" aria-hidden />
            <div>
              <dt className="text-muted">Giờ làm việc</dt>
              {info.workingHours.map((line) => <dd key={line} className="text-ink">{line}</dd>)}
            </div>
          </div>
        )}
      </dl>
    </section>
  );
}
