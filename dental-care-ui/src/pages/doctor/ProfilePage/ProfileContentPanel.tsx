// Cột phải: bio, học vấn, bằng cấp, định hướng tương lai và lịch sử khám gần nhất
import { FileText, GraduationCap, Award, Compass, CalendarX } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { StaffResponse } from "../../../types/doctor";
import type { BookingTaskResponse } from "../../../api/doctorBookingApi";
import { BOOKING_STATUS_LABEL, formatDate } from "./profileUtils";

interface ProfileContentPanelProps {
  profile: StaffResponse;
  recentBookings: BookingTaskResponse[];
}

// Dot màu theo trạng thái booking — dùng class Tailwind thay inline style hex
function StatusDot({ status }: { status: number }) {
  if (status === 4) return <div className="w-2 h-2 rounded-full shrink-0 bg-teal-500" />;
  if (status === 3) return <div className="w-2 h-2 rounded-full shrink-0 bg-amber-400" />;
  if (status >= 5) return <div className="w-2 h-2 rounded-full shrink-0 bg-red-400" />;
  return <div className="w-2 h-2 rounded-full shrink-0 bg-dental-500" />;
}

// Empty state inline nhất quán cho các section chưa có dữ liệu
function InlineEmpty({ icon: Icon, text }: { icon: React.ElementType; text: string }) {
  return (
    <div className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50 py-6 text-center">
      <div className="w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center mx-auto mb-2">
        <Icon size={15} className="text-neutral-400" />
      </div>
      <p className="text-xs text-neutral-400">{text}</p>
    </div>
  );
}

export default function ProfileContentPanel({ profile, recentBookings }: ProfileContentPanelProps) {
  const navigate = useNavigate();

  return (
    <div className="space-y-3">
      {/* Bio */}
      <div className="card">
        <div className="text-sm font-medium text-neutral-700 mb-2">Giới thiệu</div>
        {profile.bio ? (
          <p className="text-sm text-neutral-600 leading-relaxed whitespace-pre-wrap">{profile.bio}</p>
        ) : (
          <InlineEmpty icon={FileText} text='Chưa có giới thiệu. Nhấn "Chỉnh sửa hồ sơ" để cập nhật.' />
        )}
      </div>

      {/* Học vấn */}
      <div className="card">
        <div className="text-sm font-medium text-neutral-700 mb-2">
          Học vấn &amp; Kinh nghiệm công tác
        </div>
        {profile.education ? (
          <p className="text-sm text-neutral-600 leading-relaxed whitespace-pre-wrap">
            {profile.education}
          </p>
        ) : (
          <InlineEmpty icon={GraduationCap} text="Chưa có thông tin học vấn." />
        )}
      </div>

      {/* Bằng cấp & Chứng chỉ */}
      <div className="card">
        <div className="text-sm font-medium text-neutral-700 mb-2">
          Bằng cấp &amp; Chứng chỉ
        </div>
        {profile.certifications ? (
          <p className="text-sm text-neutral-600 leading-relaxed whitespace-pre-wrap mb-3">
            {profile.certifications}
          </p>
        ) : (
          <InlineEmpty icon={Award} text="Chưa có thông tin bằng cấp." />
        )}
        {(profile.certificateImages ?? []).length > 0 && (
          <div className="grid grid-cols-2 gap-4 mt-3">
            {(profile.certificateImages ?? []).map((cert, idx) => (
              <a key={cert.id} href={cert.imageUrl} target="_blank" rel="noreferrer"
                className="block group no-underline">
                <div className="w-full overflow-hidden rounded-xl border border-neutral-200">
                  <img src={cert.imageUrl} alt={cert.caption ?? `Bằng cấp ${idx + 1}`}
                    className="w-full h-64 object-cover object-top group-hover:scale-[1.02] transition-transform duration-300" />
                </div>
                {cert.caption && (
                  <p className="mt-1.5 text-xs text-neutral-500 text-center">{cert.caption}</p>
                )}
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Định hướng tương lai */}
      <div className="card">
        <div className="text-sm font-medium text-neutral-700 mb-2">Định hướng tương lai</div>
        {profile.futureDirection ? (
          <p className="text-sm text-neutral-600 leading-relaxed whitespace-pre-wrap">
            {profile.futureDirection}
          </p>
        ) : (
          <InlineEmpty icon={Compass} text="Chưa có thông tin định hướng." />
        )}
      </div>

      {/* Lịch sử khám gần nhất */}
      <div className="card">
        <div className="flex items-center justify-between mb-3">
          <div className="text-sm font-medium text-neutral-700">Lịch sử khám gần nhất</div>
          <button className="bg-transparent border-0 cursor-pointer text-xs font-medium text-dental-600 hover:text-dental-700"
            onClick={() => navigate("/doctor/bookings")}>
            Xem tất cả →
          </button>
        </div>
        {recentBookings.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 py-8 text-center">
            <div className="w-9 h-9 rounded-full bg-neutral-100 flex items-center justify-center mx-auto mb-2">
              <CalendarX size={16} className="text-neutral-400" />
            </div>
            <p className="text-sm font-medium text-neutral-600">Chưa có lịch khám nào</p>
            <p className="text-xs text-neutral-400 mt-1">Danh sách bệnh nhân sẽ hiển thị tại đây.</p>
          </div>
        ) : (
          recentBookings.map((b) => {
            const st = BOOKING_STATUS_LABEL[b.bookingStatus] ?? { label: String(b.bookingStatus), cls: "badge" };
            return (
              // Dùng div + onClick thay button bọc layout phức tạp để tránh lỗi accessibility
              <div key={b.bookingId} role="button" tabIndex={0}
                onClick={() => navigate(`/doctor/bookings/${b.bookingId}`)}
                onKeyDown={(e) => e.key === "Enter" && navigate(`/doctor/bookings/${b.bookingId}`)}
                className="w-full text-left flex items-center justify-between py-2.5 px-2 rounded-xl border-b border-neutral-100 last:border-0 hover:bg-neutral-50 transition-colors cursor-pointer">
                <div className="flex items-center gap-3">
                  <StatusDot status={b.bookingStatus} />
                  <div>
                    <div className="text-sm font-medium text-neutral-800">{b.patientName}</div>
                    <div className="text-xs text-neutral-500">
                      {formatDate(b.scheduledDate)} · {b.startTime.slice(0, 5)} · {b.serviceName}
                    </div>
                  </div>
                </div>
                <span className={`${st.cls} shrink-0 ml-2`}>{st.label}</span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
