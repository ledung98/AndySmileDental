// ── DoctorCard ──
// Card bác sĩ dùng trong DoctorsSection, tách ra để dễ tái sử dụng sau này.

import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import type { StaffResponse } from "../../../../types/doctor";
import { cloudinaryFaceCrop } from "../../../../utils/cloudinaryUtils";
import { DOCTOR_AVATAR_BG, DOCTOR_AVATAR_TEXT } from "../constants";

interface DoctorCardProps {
  doctor: StaffResponse;
  index: number;
}

export default function DoctorCard({ doctor: d, index: i }: DoctorCardProps) {
  const to = d.profileSlug
    ? `/doctors/${d.profileSlug}`
    : `/booking?doctorId=${d.staffId}`;

  // Card poster dọc: mặc định chỉ hiện ảnh/tên/khoa, hover mới trượt overlay chức danh + nút đặt lịch
  // Dùng framer-motion whileHover, không animation giả trên mobile (không có sự kiện hover thật)
  return (
    <motion.div initial="rest" whileHover="hover" animate="rest" className="w-full">
      <Link
        to={to}
        className="relative block w-full aspect-[3/4] rounded-2xl overflow-hidden text-left cursor-pointer"
      >
        {d.avatarUrl ? (
          <motion.img
            src={cloudinaryFaceCrop(d.avatarUrl, 480, 640)}
            alt={`Ảnh bác sĩ ${d.fullName}`}
            className="absolute inset-0 w-full h-full object-cover"
            loading="lazy"
            variants={{ rest: { scale: 1 }, hover: { scale: 1.05 } }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          />
        ) : (
          <motion.div
            className={`absolute inset-0 w-full h-full ${DOCTOR_AVATAR_BG[i % DOCTOR_AVATAR_BG.length]} flex items-center justify-center`}
            aria-hidden="true"
            variants={{ rest: { scale: 1 }, hover: { scale: 1.05 } }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          >
            <span className={`${DOCTOR_AVATAR_TEXT[i % DOCTOR_AVATAR_TEXT.length]} font-medium text-5xl`}>
              {d.fullName.charAt(0).toUpperCase()}
            </span>
          </motion.div>
        )}

        {/* Gradient theo brand dental-blue, chỉ đậm ở đáy để chữ nổi rõ */}
        <div
          className="absolute inset-0"
          style={{ background: "linear-gradient(to top, rgba(2,132,199,0.92) 0%, rgba(2,132,199,0.5) 35%, transparent 65%)" }}
          aria-hidden="true"
        />

        {/* Tên + khoa: luôn hiển thị cố định ở đáy card */}
        <div className="absolute inset-x-0 bottom-0 p-4">
          <p className="font-semibold text-white truncate">{d.fullName}</p>
          <p className="text-xs mt-0.5 text-white/80 truncate">
            {d.specialization ?? "Bác sĩ điều trị"}
          </p>

          {/* Overlay reveal: chức danh + nút Đặt lịch, trượt lên khi hover */}
          <motion.div
            className="overflow-hidden"
            variants={{
              rest: { gridTemplateRows: "0fr" },
              hover: { gridTemplateRows: "1fr" },
            }}
            initial="rest"
            style={{ display: "grid" }}
            transition={{ duration: 0.3, ease: "easeOut" }}
          >
            <div className="overflow-hidden">
              <p className="text-xs mt-2" style={{ color: "var(--color-dental-200)" }}>
                {d.degreeName ?? "Bác sĩ điều trị"}
              </p>
              {typeof d.experienceYears === "number" && (
                <p className="text-xs mt-1 text-white/70">{d.experienceYears} năm kinh nghiệm</p>
              )}
              <span className="btn btn-primary btn-sm mt-3 inline-flex">Đặt lịch</span>
            </div>
          </motion.div>
        </div>
      </Link>
    </motion.div>
  );
}
