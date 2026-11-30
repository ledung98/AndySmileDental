// Bảng bác sĩ trong tháng: số ca hoàn thành, doanh thu đóng góp và điểm đánh giá
import { Link } from "react-router-dom";
import type { AdminTopDoctors } from "../../../types/dashboard";
import { formatDoctorName } from "../../../utils/formatUtils";
import { formatMillions } from "./dashboardUtils";
import { EmptyWidget } from "./DashboardSkeleton";

interface Props {
  data: AdminTopDoctors;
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

export default function DashboardDoctors({ data }: Props) {
  return (
    <article
      aria-labelledby="doctors-title"
      className="card flex flex-col gap-3 p-5 md:p-6"
    >
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <h2
            id="doctors-title"
            className="text-base font-medium text-neutral-900"
          >
            Bác sĩ trong tháng
          </h2>
          <p className="mt-1 text-[13px] text-neutral-500">
            Xếp theo doanh thu đóng góp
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
        <EmptyWidget message="Chưa có bác sĩ nào có doanh thu trong tháng" />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-70 border-collapse text-sm">
            <thead>
              <tr className="text-left text-xs text-neutral-500">
                <th
                  scope="col"
                  className="border-b border-neutral-200 py-2 font-medium"
                >
                  Bác sĩ
                </th>
                <th
                  scope="col"
                  className="border-b border-neutral-200 px-2 py-2 text-right font-medium"
                >
                  Ca
                </th>
                <th
                  scope="col"
                  className="border-b border-neutral-200 px-2 py-2 text-right font-medium"
                >
                  Doanh thu
                </th>
                <th
                  scope="col"
                  className="border-b border-neutral-200 py-2 text-right font-medium"
                >
                  Đánh giá
                </th>
              </tr>
            </thead>
            <tbody>
              {data.doctors.map((doctor) => (
                <tr key={doctor.staffId}>
                  <td className="border-b border-neutral-100 py-2.5">
                    <span className="flex items-center gap-2.5">
                      {doctor.avatarUrl ? (
                        <img
                          src={doctor.avatarUrl}
                          alt=""
                          className="h-8 w-8 shrink-0 rounded-full object-cover"
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-(--ad-accent-soft) text-xs font-medium text-(--ad-accent)"
                        >
                          {initialsOf(doctor.fullName)}
                        </span>
                      )}
                      <span className="min-w-0 font-medium text-neutral-800">
                        {formatDoctorName(doctor.fullName)}
                      </span>
                    </span>
                  </td>
                  <td className="adm-num border-b border-neutral-100 px-2 py-2.5 text-right text-neutral-800">
                    {doctor.completedSessions}
                  </td>
                  <td className="adm-num whitespace-nowrap border-b border-neutral-100 px-2 py-2.5 text-right text-neutral-800">
                    {formatMillions(doctor.contributedRevenue)} tr
                  </td>
                  <td className="adm-num whitespace-nowrap border-b border-neutral-100 py-2.5 text-right text-neutral-600">
                    {doctor.averageRating == null
                      ? "Chưa có"
                      : doctor.averageRating.toLocaleString("vi-VN", {
                          maximumFractionDigits: 1,
                        })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </article>
  );
}
