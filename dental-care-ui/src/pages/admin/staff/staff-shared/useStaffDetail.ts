// Hook lấy thông tin chi tiết 1 nhân viên theo staffId
// Dùng ở AdminDoctorDetailPage — tách fetch logic ra khỏi component
import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { getStaffById } from "../../../../api/staffApi";
import type { StaffResponse } from "../../../../api/staffApi";
import { getErrorMessage } from "../../../../utils/errorUtils";

interface UseStaffDetailReturn {
  doctor: StaffResponse | null;
  loading: boolean;
  refetch: () => void;
  // Cho phép cập nhật trực tiếp khi upload avatar trả về data mới
  setDoctor: React.Dispatch<React.SetStateAction<StaffResponse | null>>;
}

export function useStaffDetail(staffId: string | undefined): UseStaffDetailReturn {
  const [doctor, setDoctor] = useState<StaffResponse | null>(null);
  const [loading, setLoading] = useState(true);

  // Gọi API lấy chi tiết nhân viên — bọc trong useCallback để dùng làm refetch
  const fetchDetail = useCallback(async () => {
    if (!staffId) return;
    setLoading(true);
    try {
      const res = await getStaffById(staffId);
      setDoctor(res.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể tải thông tin bác sĩ"));
    } finally {
      setLoading(false);
    }
  }, [staffId]);

  useEffect(() => {
    fetchDetail(); // eslint-disable-line react-hooks/set-state-in-effect
  }, [fetchDetail]);

  return { doctor, loading, refetch: fetchDetail, setDoctor };
}
