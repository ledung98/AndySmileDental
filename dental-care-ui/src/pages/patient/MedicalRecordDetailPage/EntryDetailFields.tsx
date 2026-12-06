import type { RecordEntryResponse } from "../../../api/medicalRecordApi";

// Nhãn giai đoạn điều trị Implant
const IMPLANT_STAGE_LABEL: Record<number, string> = {
  0: "Nhổ răng",
  1: "Đặt Implant",
  2: "Lành thương",
  3: "Phục hình mão răng",
};

// Hiển thị các field đặc thù theo serviceType của từng entry khám
// serviceType: 0=SINGLE, 1=BRACES, 2=IMPLANT, 3=CONSULTATION
export default function EntryDetailFields({
  entry,
  serviceType,
}: {
  entry: RecordEntryResponse;
  serviceType: number;
}) {
  if (serviceType === 0) {
    return (
      <>
        {entry.procedureCode && (
          <p>
            <span className="text-muted">Mã thủ thuật: </span>
            {entry.procedureCode}
          </p>
        )}
        {entry.procedureDetail && (
          <p>
            <span className="text-muted">Chi tiết thủ thuật: </span>
            {entry.procedureDetail}
          </p>
        )}
      </>
    );
  }

  if (serviceType === 1) {
    return (
      <>
        {entry.bracketType && (
          <p>
            <span className="text-muted">Loại mắc cài: </span>
            {entry.bracketType}
          </p>
        )}
        {entry.archWireSize && (
          <p>
            <span className="text-muted">Dây cung: </span>
            {entry.archWireSize}
          </p>
        )}
        {entry.adjustmentNote && (
          <p>
            <span className="text-muted">Ghi chú chỉnh nha: </span>
            {entry.adjustmentNote}
          </p>
        )}
        {(entry.overjetMm != null || entry.overbiteMm != null) && (
          <p>
            <span className="text-muted">Overjet/Overbite: </span>
            {entry.overjetMm ?? "—"}mm / {entry.overbiteMm ?? "—"}mm
          </p>
        )}
      </>
    );
  }

  if (serviceType === 2) {
    return (
      <>
        {entry.stage != null && (
          <p>
            <span className="text-muted">Giai đoạn: </span>
            {IMPLANT_STAGE_LABEL[entry.stage] ?? "—"}
          </p>
        )}
        {entry.implantBrand && (
          <p>
            <span className="text-muted">Hãng Implant: </span>
            {entry.implantBrand}
          </p>
        )}
        {entry.implantSize && (
          <p>
            <span className="text-muted">Kích thước: </span>
            {entry.implantSize}
          </p>
        )}
        {entry.torqueNcm != null && (
          <p>
            <span className="text-muted">Lực xoắn: </span>
            {entry.torqueNcm} Ncm
          </p>
        )}
        {entry.boneGraftUsed != null && (
          <p>
            <span className="text-muted">Ghép xương: </span>
            {entry.boneGraftUsed ? "Có" : "Không"}
          </p>
        )}
      </>
    );
  }

  return null;
}
