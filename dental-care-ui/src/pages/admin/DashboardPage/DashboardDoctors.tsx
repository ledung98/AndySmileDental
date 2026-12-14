// Bảng năng suất bác sĩ trong kỳ: số ca, thời gian khám trung bình, tỉ lệ vắng và hủy, điểm đánh giá.
// Không xếp hạng và không hiện doanh thu vì các chuyên khoa (implant, chỉnh nha, tổng quát) không so sánh trực tiếp được;
// thứ tự hiển thị theo tên
import { Link } from "react-router-dom";
import type { AdminDoctorProductivity } from "../../../types/dashboard";
import { formatDoctorName } from "../../../utils/formatUtils";
import { LOST_RATE_TARGET } from "./dashboardUtils";
import { EmptyWidget } from "./DashboardSkeleton";

interface Props {
  data: AdminDoctorProductivity;
}

// Lấy hai chữ cái đầu của tên (bỏ học vị) để làm avatar chữ khi bác sĩ chưa có ảnh
const initialsOf = (fullName: string) => {
  const words = fullName
    .replace(/^(BS|ThS|TS|PGS|GS|CKI{1,2})\.?\s+/i, "")
    .trim()
    .split(/\s+/);
  if (words.length === 1) return words[0].charAt(0).toUpperCase();
  return (words[0].charAt(0) + words[words.length - 1].charAt(0)).toUpperCase();
};

const formatNumber = (value: number) =>
  value.toLocaleString("vi-VN", { maximumFractionDigits: 1 });

export default function DashboardDoctors({ data }: Props) {
  return (
    <article
      aria-labelledby="doctors-title"
      className="card flex flex-col gap-3 p-5 md:p-6"
    >
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <h2 id="doctors-title" className="text-base font-medium text-ink">
            Năng suất bác sĩ
          </h2>
          <p className="mt-1 text-sm text-muted">
            Theo kỳ đang chọn, không xếp hạng
          </p>
        </div>
        <Link
          to="/admin/doctors"
          className="shrink-0 text-sm font-medium text-(--ad-accent) hover:underline"
        >
          Xem tất cả
        </Link>
      </div>
      {data.doctors.length === 0 ? (
        <EmptyWidget message="Chưa có bác sĩ nào có ca khám đã chốt trong kỳ này" />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-96 border-collapse text-sm">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th scope="col" className="border-b border-line py-2 font-medium">Bác sĩ</th>
                <th scope="col" className="border-b border-line px-2 py-2 text-right font-medium">Ca</th>
                <th scope="col" className="border-b border-line px-2 py-2 text-right font-medium">Phút/ca</th>
                <th scope="col" className="border-b border-line px-2 py-2 text-right font-medium">Vắng, hủy</th>
                <th scope="col" className="border-b border-line py-2 text-right font-medium">Đánh giá</th>
              </tr>
            </thead>
            <tbody>
              {data.doctors.map((doctor) => {
                const overTarget = doctor.lostRate > LOST_RATE_TARGET;
                return (
                  <tr key={doctor.staffId}>
                    <td className="border-b border-line py-2.5">
                      <span className="flex items-center gap-2.5">
                        {doctor.avatarUrl ? (
                          <img src={doctor.avatarUrl} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />
                        ) : (
                          <span
                            aria-hidden="true"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-(--ad-accent-soft) text-xs font-medium text-(--ad-accent)"
                          >
                            {initialsOf(doctor.fullName)}
                          </span>
                        )}
                        <span className="min-w-0 font-medium text-ink">
                          {formatDoctorName(doctor.fullName)}
                        </span>
                      </span>
                    </td>
                    <td className="adm-num border-b border-line px-2 py-2.5 text-right text-ink">
                      {doctor.completed}
                    </td>
                    <td className="adm-num whitespace-nowrap border-b border-line px-2 py-2.5 text-right text-muted">
                      {doctor.avgExamMinutes == null ? "Chưa có" : formatNumber(doctor.avgExamMinutes)}
                    </td>
                    <td className="border-b border-line px-2 py-2.5 text-right">
                      <span className={`adm-num whitespace-nowrap ${overTarget ? "font-medium text-danger" : "text-muted"}`}>
                        {formatNumber(doctor.lostRate)}%{overTarget ? " (cao)" : ""}
                      </span>
                    </td>
                    <td className="adm-num whitespace-nowrap border-b border-line py-2.5 text-right text-muted">
                      {doctor.averageRating == null ? "Chưa có" : formatNumber(doctor.averageRating)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </article>
  );
}
