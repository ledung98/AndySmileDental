import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { getPatientDentalChart, type ToothRecordResponse } from '../../api/dentalChartApi';
import DentalChart from './DentalChart';

interface Props {
  medicalRecordId: string;
}

/* Bệnh nhân xem sơ đồ răng của 1 phiếu khám — chỉ đọc, không có nút chỉnh sửa */
export default function DentalChartViewer({ medicalRecordId }: Props) {
  const [teeth, setTeeth] = useState<ToothRecordResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [empty, setEmpty] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const chart = await getPatientDentalChart(medicalRecordId);
        setTeeth(chart.teeth);
        if (chart.teeth.length === 0) setEmpty(true);
      } catch {
        // 404 hoặc chưa có dữ liệu thì hiện thông báo nhẹ, không toast lỗi
        setEmpty(true);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [medicalRecordId]);

  if (loading) {
    return <p className="text-sm text-neutral-400">Đang tải sơ đồ răng...</p>;
  }

  if (empty) {
    return (
      <p className="text-sm text-neutral-400">
        Bác sĩ chưa ghi nhận sơ đồ răng cho buổi khám này.
      </p>
    );
  }

  return <DentalChart teeth={teeth} readonly />;
}
